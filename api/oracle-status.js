import { ethers } from 'ethers';
const provider = new ethers.JsonRpcProvider(process.env.BSC_TESTNET_RPC);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  try {
    res.status(200).json({
      success: true,
      address: wallet.address,
      contract: process.env.CONTRACT_ADDRESS,
      network: (await provider.getNetwork()).name
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}