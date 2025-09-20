const { ethers } = require('ethers');
require('dotenv').config();

// Configuração do provider e wallet
const provider = new ethers.JsonRpcProvider(process.env.BSC_TESTNET_RPC);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

// Configuração do contrato
const contractAddress = process.env.CONTRACT_ADDRESS;
const contractABI = [
  {
    "inputs": [{"internalType":"uint256","name":"newVolume","type":"uint256"}],
    "name": "updateSearchVolume",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "currentSearchVolume",
    "outputs": [{"internalType":"uint256","name":"","type":"uint256"}],
    "stateMutability": "view",
    "type": "function"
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

// Atualiza o contrato
async function updateContractVolume() {
  const currentVolume = await contract.currentSearchVolume();
  const newVolume = await getSearchVolume();
  const change = Math.abs((newVolume - currentVolume) / currentVolume);

  if (change < 0.1) {
    return { success: true, message: 'Mudança insignificante, não atualizada' };
  }

  const gasEstimate = await contract.updateSearchVolume.estimateGas(newVolume);
  const feeData = await provider.getFeeData();
  const increasedGasPrice = Math.floor(Number(feeData.gasPrice) * 1.2);

  const tx = await contract.updateSearchVolume(newVolume, {
    gasLimit: gasEstimate,
    gasPrice: increasedGasPrice
  });
  const receipt = await tx.wait();

  return { success: true, newVolume, txHash: tx.hash, blockNumber: receipt.blockNumber };
}

// Função serverless
module.exports = async (req, res) => {
  console.log(`⏰ Trigger Oracle executado em: ${new Date().toISOString()}`);

  try {
    const result = await updateContractVolume();
    res.status(200).json(result);
  } catch (err) {
    console.error('❌ Erro ao atualizar contrato:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

// Configuração de cron da Vercel
export const config = {
  runtime: "nodejs18.x",
  schedule: "0 */6 * * *" // executa a cada 6 horas
};
