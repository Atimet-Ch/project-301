// Frontend-only wallet connection and proof-of-ownership demo.
const ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
];
const $ = id => document.getElementById(id);
const wallet = window.ethereum;
let signer = null, contract = null, account = null, chain = null;
let connected = false, busy = false, sending = false, revision = 0;
let authenticated = null;
const errorText = e => e.shortMessage || e.message || String(e);
const targetChain = BigInt(CONFIG.network.chainId);
const rightNetwork = () => chain !== null && BigInt(chain) === targetChain;
const tokenAddress = () => ethers.getAddress(CONFIG.token.address.toLowerCase());

function render() {
  $("account").textContent = account || "-";
  $("network").textContent = chain ? (rightNetwork() ? CONFIG.network.chainName : `ผิดเครือข่าย (${chain})`) : "-";
  $("auth").textContent = authenticated ? "ยืนยันลายเซ็นแล้ว (Demo)" : "ยังไม่ได้ Login";
  $("connect").disabled = busy || connected;
  $("disconnect").disabled = !connected && !busy;
  $("switchNetwork").disabled = !connected || busy || rightNetwork();
  $("login").disabled = busy || !contract || !!authenticated;
  $("addToken").disabled = busy || !contract;
  $("send").disabled = busy || sending || !contract;
}
function invalidate() {
  revision++;
  signer = contract = account = chain = authenticated = null;
  $("balance").textContent = "-";
  $("msg").textContent = "";
  render();
}
async function refreshBalance(c = contract, a = account, version = revision) {
  if (!c || !a) return;
  const raw = await c.balanceOf(a);
  if (version === revision && connected && c === contract) {
    $("balance").textContent = ethers.formatUnits(raw, CONFIG.token.decimals);
  }
}
async function syncWallet() {
  if (!connected) return;
  invalidate();
  const version = revision;
  try {
    const [accounts, network] = await Promise.all([
      wallet.request({method:"eth_accounts"}), wallet.request({method:"eth_chainId"})
    ]);
    if (version !== revision || !connected) return;
    chain = network;
    if (!accounts.length) {
      connected = false;
      $("status").textContent = "Wallet ถูกล็อกหรือยกเลิกการอนุญาต กรุณาเชื่อมต่อใหม่";
      render(); return;
    }
    account = ethers.getAddress(accounts[0]);
    if (!rightNetwork()) {
      $("status").textContent = "กรุณาสลับกลับ Ethereum Hoodi ก่อนใช้งาน SKB";
      render(); return;
    }
    const provider = new ethers.BrowserProvider(wallet);
    const nextSigner = await provider.getSigner(account);
    if (version !== revision || !connected) return;
    signer = nextSigner;
    contract = new ethers.Contract(tokenAddress(), ABI, signer);
    $("status").textContent = "เชื่อมต่อแล้ว";
    render();
    await refreshBalance();
  } catch(e) {
    if (version === revision && connected) {
      $("status").textContent = "อ่านข้อมูล Wallet ไม่สำเร็จ: " + errorText(e);
      render();
    }
  }
}
function disconnectWallet() {
  connected = false;
  busy = false;
  invalidate();
  $("status").textContent = "Disconnect แล้ว (เฉพาะเว็บไซต์)";
}
$("disconnect").onclick = disconnectWallet;
$("connect").onclick = async () => {
  if (!wallet) return alert("กรุณาติดตั้ง MetaMask");
  busy = true; render();
  const version = revision;
  try {
    $("status").textContent = "กำลังเชื่อมต่อ...";
    await wallet.request({method:"eth_requestAccounts"});
    if (version !== revision) return;
    connected = true;
    await syncWallet();
  } catch(e) {
    if (version === revision) $("status").textContent = "เชื่อมต่อไม่สำเร็จ: " + errorText(e);
  } finally { busy = false; render(); }
};
$("switchNetwork").onclick = async () => {
  if (!connected) return;
  busy = true; render();
  try {
    try {
      await wallet.request({method:"wallet_switchEthereumChain",params:[{chainId:CONFIG.network.chainId}]});
    } catch(e) {
      if (Number(e.code) !== 4902) throw e;
      await wallet.request({method:"wallet_addEthereumChain",params:[CONFIG.network]});
      if (connected) await wallet.request({method:"wallet_switchEthereumChain",params:[{chainId:CONFIG.network.chainId}]});
    }
    if (connected) await syncWallet();
  } catch(e) {
    if (connected) $("status").textContent = "สลับเครือข่ายไม่สำเร็จ: " + errorText(e);
  } finally { busy = false; render(); }
};
$("login").onclick = async () => {
  if (!signer || !contract || !rightNetwork()) return;
  const version = revision, a = account, s = signer;
  busy = true; render();
  try {
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,"0")).join("");
    const message = ["SKB Wallet Login (local demo)", `Origin: ${location.origin}`, `Address: ${a}`, `Chain ID: ${targetChain}`, `Nonce: ${nonce}`, `Issued At: ${new Date().toISOString()}`, "This is a login signature, not a transaction."].join("\n");
    const signature = await s.signMessage(message);
    if (version !== revision || !connected) return;
    if (ethers.verifyMessage(message, signature) !== a) throw new Error("ลายเซ็นไม่ตรงกับบัญชี");
    authenticated = a;
    $("status").textContent = "Login สำเร็จในหน้าเว็บ (ไม่ใช่ Backend session)";
  } catch(e) {
    if (version === revision) $("status").textContent = "Login ไม่สำเร็จ: " + errorText(e);
  } finally { busy = false; render(); }
};
$("addToken").onclick = async () => {
  if (!contract) return;
  try {
    await wallet.request({method:"wallet_watchAsset",params:{type:"ERC20",options:{...CONFIG.token,address:tokenAddress()}}});
  } catch(e) { $("status").textContent = "เพิ่มเหรียญไม่สำเร็จ: " + errorText(e); }
};
$("send").onclick = async () => {
  if (!contract || !rightNetwork() || sending) return;
  const c = contract, version = revision;
  sending = true; render();
  try {
    const to = ethers.getAddress($("to").value.trim());
    const amount = ethers.parseUnits($("amount").value, CONFIG.token.decimals);
    if (amount <= 0n) throw new Error("กรุณาใส่จำนวนที่มากกว่า 0");
    $("msg").textContent = "รอยืนยันใน MetaMask...";
    const tx = await c.transfer(to, amount);
    if (version === revision) $("msg").textContent = "ส่งแล้ว รอยืนยันบนบล็อก...";
    await tx.wait();
    if (version !== revision) return;
    const link = document.createElement("a");
    link.href = CONFIG.network.blockExplorerUrls[0] + "/tx/" + tx.hash;
    link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = "ดูธุรกรรม";
    $("msg").textContent = "โอนสำเร็จ "; $("msg").append(link);
    await refreshBalance();
  } catch(e) {
    if (version === revision) $("msg").textContent = "ผิดพลาด: " + errorText(e);
  } finally { sending = false; render(); }
};
if (wallet?.on) {
  wallet.on("accountsChanged", () => { if (connected) void syncWallet(); });
  wallet.on("chainChanged", () => { if (connected) void syncWallet(); });
  wallet.on("disconnect", disconnectWallet);
}
render();
