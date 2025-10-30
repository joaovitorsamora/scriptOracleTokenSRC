import { ethers } from 'ethers';
const provider = new ethers.JsonRpcProvider(process.env.BSC_TESTNET_RPC);
const contract = new ethers.Contract(process.env.CONTRACT_ADDRESS, [
  { inputs: [], name: 'currentSearchVolume', outputs: [{ type: 'uint256' }], stateMutability: 'view', type:'function' },
  { inputs: [], name: 'totalSupply', outputs: [{ type: 'uint256' }], stateMutability: 'view', type:'function' },
], provider);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  try {
    const currentVolumeBN = await contract.currentSearchVolume();
    const totalSupplyBN = await contract.totalSupply();
    const currentVolume = Number(currentVolumeBN) || 0;
    const totalSupply = ethers.formatUnits(totalSupplyBN, 18); // string
    res.status(200).json({ success: true, currentVolume, totalSupply });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}