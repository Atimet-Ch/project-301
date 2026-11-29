import { BrowserProvider, getAddress, type Eip1193Provider } from 'ethers';

interface WalletProvider extends Eip1193Provider {
  on(event: string, listener: (...args: unknown[]) => void): void;
  removeListener(event: string, listener: (...args: unknown[]) => void): void;
}

declare global {
  interface Window { ethereum?: WalletProvider }
}

const network = {
  chainId: '0x88bb0',
  chainName: 'Ethereum Hoodi',
  nativeCurrency: { name: 'HoodiETH', symbol: 'ETH', decimals: 18 },
  rpcUrls: ['https://ethereum-hoodi-rpc.publicnode.com'],
  blockExplorerUrls: ['https://hoodi.etherscan.io']
};

export async function connectWallet(ethereum: WalletProvider): Promise<string> {
  const chain = await ethereum.request({ method: 'eth_chainId' });
  if (chain !== network.chainId) {
    try {
      await ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: network.chainId }] });
    } catch (error) {
      if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 4902) throw error;
      await ethereum.request({ method: 'wallet_addEthereumChain', params: [network] });
    }
  }
  const accounts = await ethereum.request({ method: 'eth_requestAccounts' });
  if (!Array.isArray(accounts) || typeof accounts[0] !== 'string') throw new Error('ไม่พบบัญชีในกระเป๋า');
  if (await ethereum.request({ method: 'eth_chainId' }) !== network.chainId) throw new Error('กรุณาเลือกเครือข่าย Hoodi');
  return getAddress(accounts[0]);
}

export async function signMessage(ethereum: WalletProvider, address: string, message: string): Promise<string> {
  const signer = await new BrowserProvider(ethereum).getSigner(address);
  return signer.signMessage(message);
}

export async function walletMatches(ethereum: WalletProvider, address: string): Promise<boolean> {
  const accounts = await ethereum.request({ method: 'eth_accounts' });
  const chain = await ethereum.request({ method: 'eth_chainId' });
  return Array.isArray(accounts) && typeof accounts[0] === 'string' &&
    accounts[0].toLowerCase() === address.toLowerCase() && chain === network.chainId;
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/${path}`, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  if (!response.ok) {
    const data: unknown = await response.json();
    const message = typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string'
      ? data.error : 'เกิดข้อผิดพลาดจากเซิร์ฟเวอร์';
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
