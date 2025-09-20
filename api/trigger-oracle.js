const { ethers } = require('ethers');

// Provider e wallet
const providerUrl = process.env.BSC_TESTNET_RPC;
const provider = new ethers.JsonRpcProvider(providerUrl);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

// Contrato
const contractAddress = process.env.CONTRACT_ADDRESS;
const contractABI = [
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
  }
];
const contract = new ethers.Contract(contractAddress, contractABI, wallet);

// Função para gerar volume simulado
async function getSearchVolume() {
  const baseVolume = 100000;
  const randomFactor = 0.8 + Math.random() * 0.4;
  const hour = new Date().getHours();
  const timeFactor = hour >= 9 && hour <= 17 ? 1.3 : 0.9;
  return Math.floor(baseVolume * randomFactor * timeFactor);
}

// Atualiza contrato - CORRIGIDO
async function updateContractVolume() {
  try {
    const currentVolume = await contract.currentSearchVolume();
    
    // Converter BigInt para número para cálculos
    const currentVolumeNum = Number(currentVolume);
    const newVolume = await getSearchVolume();
    
    // Calcular mudança percentual
    const change = Math.abs((newVolume - currentVolumeNum) / currentVolumeNum);

    if (change < 0.1) {
      return { 
        success: true, 
        message: 'Mudança insignificante (<10%), não atualizou',
        currentVolume: currentVolumeNum,
        newVolume: newVolume
      };
    }

    // Estimar gas - converter newVolume para BigInt para a chamada do contrato
    const gasEstimate = await contract.updateSearchVolume.estimateGas(BigInt(newVolume));
    
    // Obter preço do gas e aumentar 20%
    const feeData = await provider.getFeeData();
    const increasedGasPrice = (feeData.gasPrice * 120n) / 100n;

    // Enviar transação
    const tx = await contract.updateSearchVolume(BigInt(newVolume), {
      gasLimit: gasEstimate,
      gasPrice: increasedGasPrice
    });
    
    const receipt = await tx.wait();

    return { 
      success: true, 
      newVolume, 
      txHash: tx.hash, 
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString()
    };
    
  } catch (error) {
    console.error('Erro em updateContractVolume:', error);
    throw error;
  }
}

// Função serverless
module.exports = async (req, res) => {
  // Configurar CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  // Responder imediatamente para requisições OPTIONS (preflight)
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Permitir apenas POST
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      success: false, 
      error: 'Método não permitido. Use POST.' 
    });
  }

  console.log(`⏰ Trigger Oracle executado em: ${new Date().toISOString()}`);
  
  try {
    const result = await updateContractVolume();
    res.status(200).json(result);
  } catch (err) {
    console.error('❌ Erro ao atualizar contrato:', err.message);
    
    // Verificar se é erro de saldo insuficiente
    if (err.message.includes('insufficient funds')) {
      return res.status(400).json({ 
        success: false, 
        error: 'Saldo insuficiente para gas. Obtenha BNB de teste em https://testnet.binance.org/faucet-smart'
      });
    }
    
    res.status(500).json({ 
      success: false, 
      error: err.message,
      details: 'Verifique as variáveis de ambiente e a conexão com a blockchain'
    });
  }
};

// Configuração específica para esta função no Vercel
exports.config = {
  maxDuration: 30, // 30 segundos
};