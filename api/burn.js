import { ethers } from 'ethers';

// Configuração do provedor e carteira (owner do contrato)
const provider = new ethers.JsonRpcProvider(process.env.BSC_TESTNET_RPC);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

// ABI do contrato (apenas a função burn e owner)
const contractABI = [
  {
    inputs: [{ 
      internalType: "uint256", 
      name: "amount", 
      type: "uint256" 
    }],
    name: "burn",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function"
  },
  {
    inputs: [],
    name: "owner",
    outputs: [{ 
      internalType: "address", 
      name: "", 
      type: "address" 
    }],
    stateMutability: "view",
    type: "function"
  }
];

const contract = new ethers.Contract(
  process.env.CONTRACT_ADDRESS,
  contractABI,
  wallet
);

export default async function handler(req, res) {
  // Configuração CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Lidar com requisição OPTIONS (preflight)
  if (req.method === 'OPTIONS') return res.status(200).end();

  // Só aceita POST
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      success: false, 
      error: 'Método não permitido. Use POST.' 
    });
  }

  // Extrair parâmetros do corpo da requisição
  const { amount } = req.body;

  // Validação dos parâmetros
  if (!amount) {
    return res.status(400).json({ 
      success: false, 
      error: 'Parâmetro "amount" ausente no corpo da requisição.' 
    });
  }

  if (isNaN(amount) || Number(amount) <= 0) {
    return res.status(400).json({ 
      success: false, 
      error: 'O valor do "amount" deve ser um número positivo.' 
    });
  }

  try {
    // Verificar se quem está chamando é o owner do contrato
    const contractOwner = await contract.owner();
    if (wallet.address.toLowerCase() !== contractOwner.toLowerCase()) {
      return res.status(403).json({ 
        success: false, 
        error: 'Apenas o owner do contrato pode queimar tokens.' 
      });
    }

    // Converter o amount para BigInt (compatível com ethers v6)
    const amountBigInt = BigInt(amount);

    // Executar a transação de burn
    const tx = await contract.burn(amountBigInt);
    
    // Aguardar a confirmação da transação
    await tx.wait();

    // Responder com sucesso
    res.status(200).json({ 
      success: true, 
      message: `${amount} tokens foram queimados com sucesso!`,
      txHash: tx.hash 
    });

  } catch (err) {
    console.error('Erro ao queimar tokens:', err);
    
    // Tratamento de erros específicos
    let errorMessage = err.message;
    if (err.code === 'INVALID_ARGUMENT' && err.message.includes('amount')) {
      errorMessage = 'Valor inválido para queima. Certifique-se de que é um número inteiro positivo.';
    }

    res.status(500).json({ 
      success: false, 
      error: errorMessage 
    });
  }
}