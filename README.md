# Skibidi Coin (SKB)

- เครือข่าย: Hoodi (testnet)
- Contract: 0xEdb07cA05a896E3ad15452613d3AA1d1483a6dDD
- Explorer: https://hoodi.etherscan.io/address/0xEdb07cA05a896E3ad15452613d3AA1d1483a6dDD

## วิธีใช้
1. ติดตั้ง MetaMask และขอ HoodiETH จาก faucet
2. git clone https://github.com/Atimet-Ch/project-301.git
3. cd project-301/my-token/web && npx serve
4. เปิด http://localhost:3000 กด "เชื่อมต่อ" แล้ว "เพิ่มเหรียญเข้า MetaMask"

**ห้าม deploy contract ใหม่** ให้ใช้ address ข้างบนเท่านั้น
## Wallet lifecycle update
- Connect Wallet: request access to the current MetaMask account.
- Account/network changes: clear local login, refresh account and balance; wrong network disables token operations. Use the Hoodi switch button to return.
- Disconnect Wallet: clears website state only, not MetaMask permissions. Reconnect manually; refresh clears local login.
- Login: sign a random, origin-bound challenge and verify locally with ethers.verifyMessage. No gas; no backend session or production authentication. For multiplayer, add server-issued single-use expiring challenges, server-side verification and secure sessions.
- Test using two MetaMask accounts, switching networks, rejecting a signature, disconnecting and reconnecting. No contract redeployment needed.
