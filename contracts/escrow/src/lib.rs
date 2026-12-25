#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Bytes,
    BytesN, Env,
};

// SHA-256 of the public Stellar testnet passphrase. Reject other networks at deployment.
const TESTNET_ID: [u8; 32] = [
    206, 224, 48, 45, 89, 132, 77, 50, 189, 202, 145, 92, 130, 3, 221, 68, 179, 63, 187, 126, 220,
    25, 5, 30, 163, 122, 190, 223, 40, 236, 212, 114,
];
// Bound rent extensions. Persistent entries can be restored after expiry.
const TTL_TARGET: u32 = 518_400;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum State {
    Funded,
    Submitted,
    Released,
    Refunded,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Milestone {
    pub id: u64,
    pub payer: Address,
    pub payee: Address,
    pub amount: i128,
    pub deadline: u64,
    pub state: State,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Token,
    NextId,
    Milestone(u64),
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum EscrowError {
    WrongNetwork = 1,
    InvalidParties = 2,
    InvalidAmount = 3,
    InvalidDeadline = 4,
    MissingMilestone = 5,
    InvalidState = 6,
    NotExpired = 7,
    Expired = 8,
    IdExhausted = 9,
    InvalidConfiguration = 10,
}

#[contractevent]
pub struct MilestoneChanged {
    #[topic]
    pub id: u64,
    pub state: State,
    pub payer: Address,
    pub payee: Address,
    pub amount: i128,
    pub deadline: u64,
}

#[contract]
pub struct Escrow;

#[contractimpl]
impl Escrow {
    pub fn __constructor(env: Env) -> Result<(), EscrowError> {
        if env.ledger().network_id() != BytesN::from_array(&env, &TESTNET_ID) {
            return Err(EscrowError::WrongNetwork);
        }
        // Asset XDR discriminator 0 = native XLM. Its SAC address is network-derived,
        // not caller-controlled. No admin or token replacement entry point exists.
        let native = env
            .deployer()
            .with_stellar_asset(Bytes::from_slice(&env, &[0, 0, 0, 0]))
            .deployed_address();
        env.storage().instance().set(&Key::Token, &native);
        env.storage().instance().set(&Key::NextId, &1u64);
        Ok(())
    }

    pub fn token(env: Env) -> Result<Address, EscrowError> {
        token_address(&env)
    }

    pub fn fund(
        env: Env,
        payer: Address,
        payee: Address,
        amount: i128,
        deadline: u64,
    ) -> Result<u64, EscrowError> {
        let self_address = env.current_contract_address();
        if payer == payee || payer == self_address || payee == self_address {
            return Err(EscrowError::InvalidParties);
        }
        // Bound amount to the native asset's signed 64-bit stroop range.
        if amount <= 0 || amount > i64::MAX as i128 {
            return Err(EscrowError::InvalidAmount);
        }
        if deadline <= env.ledger().timestamp() {
            return Err(EscrowError::InvalidDeadline);
        }
        payer.require_auth();
        let id: u64 = env
            .storage()
            .instance()
            .get(&Key::NextId)
            .ok_or(EscrowError::InvalidConfiguration)?;
        let next = id.checked_add(1).ok_or(EscrowError::IdExhausted)?;
        if env.storage().persistent().has(&Key::Milestone(id)) {
            return Err(EscrowError::InvalidConfiguration);
        }
        let native = token_address(&env)?;
        let record = Milestone {
            id,
            payer: payer.clone(),
            payee,
            amount,
            deadline,
            state: State::Funded,
        };
        // Persist before external call; host rolls back BOTH state and transfers if the call fails.
        env.storage().instance().set(&Key::NextId, &next);
        save(&env, &record);
        token::Client::new(&env, &native).transfer(&payer, &self_address, &amount);
        emit(&env, &record);
        Ok(id)
    }

    pub fn get(env: Env, id: u64) -> Result<Milestone, EscrowError> {
        load(&env, id)
    }

    /// Explicit rent maintenance; the caller pays the testnet transaction fee.
    pub fn keep_alive(env: Env, id: u64) -> Result<(), EscrowError> {
        load(&env, id)?;
        extend(&env, id);
        Ok(())
    }

    pub fn submit(env: Env, id: u64) -> Result<(), EscrowError> {
        let mut record = load(&env, id)?;
        if record.state != State::Funded {
            return Err(EscrowError::InvalidState);
        }
        if env.ledger().timestamp() >= record.deadline {
            return Err(EscrowError::Expired);
        }
        record.payee.require_auth();
        record.state = State::Submitted;
        save(&env, &record);
        emit(&env, &record);
        Ok(())
    }

    pub fn release(env: Env, id: u64) -> Result<(), EscrowError> {
        let mut record = load(&env, id)?;
        if record.state != State::Submitted {
            return Err(EscrowError::InvalidState);
        }
        record.payer.require_auth();
        record.state = State::Released;
        let recipient = record.payee.clone();
        payout(&env, &record, &recipient)
    }

    pub fn refund_expired(env: Env, id: u64) -> Result<(), EscrowError> {
        let mut record = load(&env, id)?;
        if record.state != State::Funded {
            return Err(EscrowError::InvalidState);
        }
        if env.ledger().timestamp() < record.deadline {
            return Err(EscrowError::NotExpired);
        }
        record.payer.require_auth();
        record.state = State::Refunded;
        let recipient = record.payer.clone();
        payout(&env, &record, &recipient)
    }

    pub fn cancel_mutual(env: Env, id: u64) -> Result<(), EscrowError> {
        let mut record = load(&env, id)?;
        if record.state != State::Funded && record.state != State::Submitted {
            return Err(EscrowError::InvalidState);
        }
        record.payer.require_auth();
        record.payee.require_auth();
        record.state = State::Refunded;
        let recipient = record.payer.clone();
        payout(&env, &record, &recipient)
    }
}

fn token_address(env: &Env) -> Result<Address, EscrowError> {
    env.storage()
        .instance()
        .get(&Key::Token)
        .ok_or(EscrowError::InvalidConfiguration)
}

fn extend(env: &Env, id: u64) {
    let target = core::cmp::min(TTL_TARGET, env.storage().max_ttl());
    if target > 1 {
        env.storage().instance().extend_ttl(target / 2, target);
        env.storage()
            .persistent()
            .extend_ttl(&Key::Milestone(id), target / 2, target);
    }
}

fn load(env: &Env, id: u64) -> Result<Milestone, EscrowError> {
    let record = env
        .storage()
        .persistent()
        .get(&Key::Milestone(id))
        .ok_or(EscrowError::MissingMilestone)?;
    Ok(record)
}

fn save(env: &Env, record: &Milestone) {
    env.storage()
        .persistent()
        .set(&Key::Milestone(record.id), record);
    extend(env, record.id);
}

fn emit(env: &Env, record: &Milestone) {
    MilestoneChanged {
        id: record.id,
        state: record.state.clone(),
        payer: record.payer.clone(),
        payee: record.payee.clone(),
        amount: record.amount,
        deadline: record.deadline,
    }
    .publish(env);
}

fn payout(env: &Env, record: &Milestone, recipient: &Address) -> Result<(), EscrowError> {
    let native = token_address(env)?;
    save(env, record);
    token::Client::new(env, &native).transfer(
        &env.current_contract_address(),
        recipient,
        &record.amount,
    );
    emit(env, record);
    Ok(())
}

#[cfg(test)]
mod test;
