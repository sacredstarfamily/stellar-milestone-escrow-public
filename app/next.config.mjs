/** @type {import('next').NextConfig} */
const config = {
  // Public identifier only: keep the deployed Vite variable as a rollback-compatible fallback.
  env: {
    NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID:
      process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || process.env.VITE_WALLETCONNECT_PROJECT_ID || '',
  },
};
export default config;
