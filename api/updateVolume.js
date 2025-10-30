import { ethers } from 'ethers';

const provider = new ethers.JsonRpcProvider(process.env.BSC_TESTNET_RPC);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

const contract = new ethers.Contract(
  process.env.CONTRACT_ADDRESS,
  [
    { inputs: [{ internalType: "uint256", name: "newVolume", type: "uint256" }], name: "updateSearchVolume", outputs: [], stateMutability: "nonpayable", type: "function" },
    { inputs: [], name: "currentSearchVolume", outputs: [{ internalType: "uint256", name: "", type: "uint256" }], stateMutability: "view", type: "function" }
  ],
  wallet
);

function getSearchVolume() {
  const baseVolume = 100000;
  const randomFactor = 0.8 + Math.random() * 0.4;
  const hour = new Date().getHours();
  const timeFactor = hour >= 9 && hour <= 17 ? 1.3 : 0.9;
  return Math.floor(baseVolume * randomFactor * timeFactor);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Use POST' });

  try {
    const currentVolume = Number(await contract.currentSearchVolume()) || 0;
    const manualVolume = req.body && req.body.volume ? Number(req.body.volume) : null;
    const newVolume = manualVolume || getSearchVolume();
    if (currentVolume !== 0) {
      const diffRatio = Math.abs(newVolume - currentVolume) / currentVolume;
      if (diffRatio < 0.1) {
        return res.status(200).json({ success: true, message: 'Mudança <10%, não atualizou', currentVolume, newVolume });
      }
    }
    const tx = await contract.updateSearchVolume(BigInt(newVolume));
    await tx.wait();
    res.status(200).json({ success: true, newVolume, txHash: tx.hash });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}