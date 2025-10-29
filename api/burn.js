import { ethers } from 'ethers';

const provider = new ethers.JsonRpcProvider(process.env.BSC_TESTNET_RPC);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider); // <- dono do contrato

const contract = new ethers.Contract(
  process.env.CONTRACT_ADDRESS,
  [
    {
      inputs: [{ internalType: "uint256", name: "amount", type: "uint256" }],
      name: "burn",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [],
      name: "owner",
      outputs: [{ internalType: "address", name: "", type: "address" }],
      stateMutability: "view",
      type: "function"
    }
  ],
  wallet
);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Use POST' });

  const { amount } = req.body;
  if (!amount) return res.status(400).json({ success: false, error: 'Parâmetro "amount" ausente' });

  try {
    const owner = await contract.owner();
    if (wallet.address.toLowerCase() !== owner.toLowerCase()) {
      return res.status(403).json({ success: false, error: 'Somente o owner pode queimar tokens' });
    }

    const tx = await contract.burn(BigInt(amount));
    await tx.wait();
    res.status(200).json({ success: true, txHash: tx.hash });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}
