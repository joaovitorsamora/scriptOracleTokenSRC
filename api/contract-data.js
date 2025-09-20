const { ethers } = require('ethers');

// Configuração do provider - usando variáveis de ambiente da Vercel
const providerUrl = process.env.BSC_TESTNET_RPC;
const provider = new ethers.JsonRpcProvider(providerUrl);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

const contractAddress = process.env.CONTRACT_ADDRESS;
const contractABI = [
  {
    inputs: [],
    name: "currentSearchVolume",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function"
  }
];

const contract = new ethers.Contract(contractAddress, contractABI, wallet);

module.exports = async (req, res) => {
  // Configurar CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  // Responder imediatamente para requisições OPTIONS (preflight)
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const currentVolume = await contract.currentSearchVolume();
    res.status(200).json({
      success: true,
      currentVolume: parseInt(currentVolume),
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Erro em contract-data:', err);
    res.status(500).json({ 
      success: false, 
      error: err.message,
      details: 'Verifique as variáveis de ambiente e a conexão com a blockchain'
    });
  }
};