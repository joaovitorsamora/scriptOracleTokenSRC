const { ethers } = require('ethers');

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
    res.status(200).json({
      success: true,
      status: 'online',
      address: process.env.PRIVATE_KEY ? new ethers.Wallet(process.env.PRIVATE_KEY).address : 'Não configurado',
      contract: process.env.CONTRACT_ADDRESS || 'Não configurado',
      network: process.env.BSC_TESTNET_RPC ? 'BSC Testnet' : 'Não configurado',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Erro em oracle-status:', err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};