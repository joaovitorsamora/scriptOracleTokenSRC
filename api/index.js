const { ethers } = require('ethers');
const provider = new ethers.JsonRpcProvider(process.env.BSC_TESTNET_RPC);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

const contract = new ethers.Contract(
  process.env.CONTRACT_ADDRESS,
  [
    {
      inputs: [{ internalType: "uint256", name: "newVolume", type: "uint256" }],
      name: "updateSearchVolume",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [],
      name: "currentSearchVolume",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "getTokenValue",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [],
      name: "totalSupply",
      outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
      stateMutability: "view",
      type: "function"
    },
    {
      inputs: [
        { internalType: "address", name: "to", type: "address" },
        { internalType: "uint256", name: "amount", type: "uint256" }
      ],
      name: "mintTokens",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [
        { internalType: "address", name: "from", type: "address" },
        { internalType: "uint256", name: "amount", type: "uint256" }
      ],
      name: "burnTokens",
      outputs: [],
      stateMutability: "nonpayable",
      type: "function"
    },
    {
      inputs: [
        { internalType: "address", name: "spender", type: "address" },
        { internalType: "uint256", name: "amount", type: "uint256" }
      ],
      name: "approve",
      outputs: [{ internalType: "bool", name: "", type: "bool" }],
      stateMutability: "nonpayable",
      type: "function"
    }
  ],
  wallet
);

// Utilitário para volume simulado
async function getSearchVolume() {
  const baseVolume = 100000;
  const randomFactor = 0.8 + Math.random() * 0.4;
  const hour = new Date().getHours();
  const timeFactor = hour >= 9 && hour <= 17 ? 1.3 : 0.9;
  return Math.floor(baseVolume * randomFactor * timeFactor);
}

// Endpoint: Atualizar volume de buscas
exports.updateVolume = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Use POST' });

  try {
    const currentVolume = Number(await contract.currentSearchVolume());
    const newVolume = await getSearchVolume();

    if (Math.abs((newVolume - currentVolume) / currentVolume) < 0.1) {
      return res.status(200).json({
        success: true,
        message: 'Mudança <10%, não atualizou',
        currentVolume,
        newVolume
      });
    }

    const tx = await contract.updateSearchVolume(BigInt(newVolume));
    await tx.wait();

    res.status(200).json({
      success: true,
      newVolume,
      txHash: tx.hash
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// Endpoint: Cunhar tokens
exports.mint = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Use POST' });

  const { to, amount } = req.body;
  if (!to || !amount) return res.status(400).json({ success: false, error: 'Parâmetros ausentes' });

  try {
    const tx = await contract.mintTokens(to, BigInt(amount));
    await tx.wait();
    res.status(200).json({ success: true, txHash: tx.hash });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// Endpoint: Queimar tokens
exports.burn = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Use POST' });

  const { from, amount } = req.body;
  if (!from || !amount) return res.status(400).json({ success: false, error: 'Parâmetros ausentes' });

  try {
    await contract.approve(process.env.CONTRACT_ADDRESS, BigInt(amount));
    const tx = await contract.burnTokens(from, BigInt(amount));
    await tx.wait();
    res.status(200).json({ success: true, txHash: tx.hash });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};