use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke},
    IntoVal,
};

struct Fixture {
    env: Env,
    contract: Address,
    token: Address,
    payer: Address,
    payee: Address,
    stranger: Address,
}

impl Fixture {
    fn new() -> Self {
        let env = Env::default();
        env.ledger().set_network_id(TESTNET_ID);
        env.ledger().set_timestamp(10);
        let contract = env.register(Escrow, ());
        let client = EscrowClient::new(&env, &contract);
        let expected = env
            .deployer()
            .with_stellar_asset(Bytes::from_slice(&env, &[0, 0, 0, 0]))
            .deployed_address();
        assert_eq!(client.token(), expected);
        let admin = Address::generate(&env);
        let payer = Address::generate(&env);
        let payee = Address::generate(&env);
        let stranger = Address::generate(&env);
        // Test host SAC uses a mintable synthetic asset, NOT testnet XLM. There is
        // no production setter; override storage only from the host test harness.
        let token = env.register_stellar_asset_contract_v2(admin).address();
        env.as_contract(&contract, || {
            env.storage().instance().set(&Key::Token, &token)
        });
        token::StellarAssetClient::new(&env, &token)
            .mock_all_auths()
            .mint(&payer, &1_000);
        Self {
            env,
            contract,
            token,
            payer,
            payee,
            stranger,
        }
    }
    fn client(&self) -> EscrowClient<'_> {
        EscrowClient::new(&self.env, &self.contract)
    }
    fn balances(&self) -> (i128, i128, i128) {
        let t = token::Client::new(&self.env, &self.token);
        (
            t.balance(&self.payer),
            t.balance(&self.payee),
            t.balance(&self.contract),
        )
    }
    fn fund(&self, amount: i128) -> u64 {
        self.client()
            .mock_all_auths()
            .fund(&self.payer, &self.payee, &amount, &100)
    }
}

#[test]
#[should_panic]
fn constructor_rejects_non_testnet() {
    let env = Env::default();
    env.ledger().set_network_id([0; 32]);
    env.register(Escrow, ());
}

#[test]
fn fund_submit_release_and_balance_isolation() {
    let f = Fixture::new();
    let a = f.fund(300);
    let b = f.fund(200);
    assert_eq!((a, b), (1, 2));
    assert_eq!(f.balances(), (500, 0, 500));
    let client = f.client();
    client.mock_all_auths().submit(&a);
    f.env.ledger().set_timestamp(101);
    client.mock_all_auths().release(&a);
    assert_eq!(client.get(&a).state, State::Released);
    assert_eq!(client.get(&b).state, State::Funded);
    assert_eq!(f.balances(), (500, 300, 200));
    assert!(client.mock_all_auths().try_release(&a).is_err());
    assert!(client.mock_all_auths().try_refund_expired(&a).is_err());
    assert_eq!(f.balances(), (500, 300, 200));
}

#[test]
fn invalid_and_insufficient_funding_is_atomic() {
    let f = Fixture::new();
    let c = f.client();
    assert!(c
        .mock_all_auths()
        .try_fund(&f.payer, &f.payee, &0, &100)
        .is_err());
    assert!(c
        .mock_all_auths()
        .try_fund(&f.payer, &f.payee, &-1, &100)
        .is_err());
    assert!(c
        .mock_all_auths()
        .try_fund(&f.payer, &f.payer, &1, &100)
        .is_err());
    assert!(c
        .mock_all_auths()
        .try_fund(&f.contract, &f.payee, &1, &100)
        .is_err());
    assert!(c
        .mock_all_auths()
        .try_fund(&f.payer, &f.contract, &1, &100)
        .is_err());
    assert!(c
        .mock_all_auths()
        .try_fund(&f.payer, &f.payee, &1, &10)
        .is_err());
    assert!(c
        .mock_all_auths()
        .try_fund(&f.payer, &f.payee, &1_001, &100)
        .is_err());
    assert!(c.try_get(&1).is_err());
    assert_eq!(f.balances(), (1_000, 0, 0));
    assert_eq!(f.fund(10), 1);
}

#[test]
fn refund_only_after_deadline_and_never_after_submission() {
    let f = Fixture::new();
    let pending = f.fund(300);
    let ready = f.fund(100);
    let c = f.client();
    c.mock_all_auths().submit(&ready);
    assert!(c.mock_all_auths().try_refund_expired(&pending).is_err());
    f.env.ledger().set_timestamp(100);
    assert!(c.mock_all_auths().try_submit(&pending).is_err());
    assert!(c.mock_all_auths().try_refund_expired(&ready).is_err());
    c.mock_all_auths().refund_expired(&pending);
    assert_eq!(c.get(&pending).state, State::Refunded);
    assert!(c.mock_all_auths().try_refund_expired(&pending).is_err());
    assert_eq!(f.balances(), (900, 0, 100));
}

#[test]
fn unauthorized_calls_and_mutual_cancellation() {
    let f = Fixture::new();
    let c = f.client();
    assert!(c.try_fund(&f.payer, &f.payee, &1, &100).is_err());
    let id = f.fund(400);
    let args: soroban_sdk::Vec<soroban_sdk::Val> = (id,).into_val(&f.env);
    // Exact wrong-actor authorization, not blanket mocking of all signatures.
    let wrong_submit = MockAuth {
        address: &f.stranger,
        invoke: &MockAuthInvoke {
            contract: &f.contract,
            fn_name: "submit",
            args: args.clone(),
            sub_invokes: &[],
        },
    };
    assert!(c.mock_auths(&[wrong_submit]).try_submit(&id).is_err());
    assert!(c.try_submit(&id).is_err());
    c.mock_all_auths().submit(&id);
    let wrong_release = MockAuth {
        address: &f.payee,
        invoke: &MockAuthInvoke {
            contract: &f.contract,
            fn_name: "release",
            args: args.clone(),
            sub_invokes: &[],
        },
    };
    assert!(c.mock_auths(&[wrong_release]).try_release(&id).is_err());
    let one_signer = MockAuth {
        address: &f.payer,
        invoke: &MockAuthInvoke {
            contract: &f.contract,
            fn_name: "cancel_mutual",
            args,
            sub_invokes: &[],
        },
    };
    assert!(c.mock_auths(&[one_signer]).try_cancel_mutual(&id).is_err());
    assert_eq!(f.balances(), (600, 0, 400));
    c.mock_all_auths().cancel_mutual(&id);
    assert_eq!(c.get(&id).state, State::Refunded);
    assert_eq!(f.balances(), (1_000, 0, 0));
}
