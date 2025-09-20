const { ethers } = require('ethers');
require('dotenv').config();

const provider = new ethers.JsonRpcProvider(process.env.BSC_TESTNET_RPC);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

module.exports = async (req, res) => {
  try {
    res.status(200).json({
      status: 'online',
      address: wallet.address,
      contract: process.env.CONTRACT_ADDRESS,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
