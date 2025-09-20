const { ethers } = require('ethers');
const cron = require('node-cron');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const corsOptions = {
  origin: ["http://localhost:3000", "https://oracle-five-lake.vercel.app"],
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type"]
};
app.use(cors(corsOptions));

app.use(express.json());

const PORT = process.env.PORT || 3000;

// Configuração do provider
const providerUrl = process.env.BSC_TESTNET_RPC || 'https://data-seed-prebsc-1-s1.binance.org:8545/';
const provider = new ethers.JsonRpcProvider(providerUrl);

// Validação da chave privada
const privateKey = process.env.PRIVATE_KEY;
if (!privateKey) {
    console.error('❌ PRIVATE_KEY não encontrada no arquivo .env');
    process.exit(1);
}

if (!privateKey.startsWith('0x')) {
    console.error('❌ A chave privada deve começar com "0x"');
    process.exit(1);
}

// Configuração da wallet
let wallet;
try {
    wallet = new ethers.Wallet(privateKey, provider);
    console.log('✅ Conta configurada: ', wallet.address);
} catch (error) {
    console.error('❌ Erro ao configurar a wallet:', error.message);
    process.exit(1);
}

// Configuração do contrato
const contractAddress = process.env.CONTRACT_ADDRESS;
if (!contractAddress) {
    console.error('❌ CONTRACT_ADDRESS não encontrado no arquivo .env');
    process.exit(1);
}

const contractABI = [
    {
        "inputs": [
            {
                "internalType": "uint256",
                "name": "newVolume",
                "type": "uint256"
            }
        ],
        "name": "updateSearchVolume",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function"
    },
    {
        "inputs": [],
        "name": "currentSearchVolume",
        "outputs": [
            {
                "internalType": "uint256",
                "name": "",
                "type": "uint256"
            }
        ],
        "stateMutability": "view",
        "type": "function"
    }
];

const contract = new ethers.Contract(contractAddress, contractABI, wallet);

// Função para obter dados simulados de busca
async function getSearchVolume() {
    try {
        console.log('🔍 Obtendo dados de volume de busca...');
        
        // Simulação de dados - em produção, substitua por APIs reais
        const baseVolume = 100000;
        const randomFactor = 0.8 + Math.random() * 0.4; // Entre 0.8 e 1.2
        
        // Simular variação baseada na hora do dia
        const now = new Date();
        const hour = now.getHours();
        const isPeakTime = hour >= 9 && hour <= 17;
        const timeFactor = isPeakTime ? 1.3 : 0.9;
        
        const searchVolume = Math.floor(baseVolume * randomFactor * timeFactor);
        console.log(`📊 Volume simulado: ${searchVolume.toLocaleString()}`);
        
        return searchVolume;
    } catch (error) {
        console.error('❌ Erro ao obter volume de busca:', error.message);
        return 100000; // Valor padrão em caso de erro
    }
}

// Função para atualizar o contrato
async function updateContractVolume() {
    try {
        console.log('\n🔄 Iniciando atualização do contrato...');
        
        // Obter volume atual do contrato
        const currentVolume = await contract.currentSearchVolume();
        console.log(`📈 Volume atual no contrato: ${parseInt(currentVolume).toLocaleString()}`);
        
        // Obter novo volume
        const newVolume = await getSearchVolume();
        
        // Verificar se há mudança significativa (>10%)
        const change = Math.abs((newVolume - currentVolume) / currentVolume);
        if (change < 0.1) {
            console.log('➡️  Mudança insignificante (<10%). Atualização não necessária.');
            return { success: true, message: 'Mudança insignificante, atualização não necessária' };
        }
        
        console.log(`🔄 Atualizando contrato com novo volume: ${newVolume.toLocaleString()}`);
        
        // Estimar gas
        const gasEstimate = await contract.updateSearchVolume.estimateGas(newVolume);
        
        // Obter preço do gas
        const feeData = await provider.getFeeData();
        const increasedGasPrice = Math.floor(Number(feeData.gasPrice) * 1.2); // Aumentar 20% para garantir confirmação
        
        console.log(`⛽ Gas estimado: ${gasEstimate}`);
        console.log(`⛽ Preço do gas: ${ethers.formatUnits(increasedGasPrice, 'gwei')} Gwei`);
        
        // Enviar transação
        const tx = await contract.updateSearchVolume(newVolume, {
            gasLimit: gasEstimate,
            gasPrice: increasedGasPrice
        });
        
        console.log('📤 Transação enviada:', tx.hash);
        
        // Aguardar confirmação
        const receipt = await tx.wait();
        console.log('✅ Transação confirmada no bloco:', receipt.blockNumber);
        console.log(`✅ Volume atualizado para: ${newVolume.toLocaleString()}`);
        
        return { 
            success: true, 
            message: 'Volume atualizado com sucesso',
            transactionHash: tx.hash,
            newVolume: newVolume
        };
        
    } catch (error) {
        console.error('❌ Erro ao atualizar contrato:', error.message);
        
        // Verificar se é erro de saldo insuficiente
        if (error.message.includes('insufficient funds')) {
            console.error('💸 Saldo insuficiente para gas. Obtenha BNB de teste:');
            console.error('🌐 https://testnet.binance.org/faucet-smart');
            
            return { 
                success: false, 
                message: 'Saldo insuficiente para gas',
                error: error.message 
            };
        }
        
        return { 
            success: false, 
            message: 'Erro ao atualizar contrato',
            error: error.message 
        };
    }
}

// Rotas da API
app.get('/api/oracle-status', (req, res) => {
    res.json({ 
        status: 'online', 
        address: wallet.address,
        contract: contractAddress,
        lastUpdate: new Date().toISOString()
    });
});

app.post('/api/trigger-oracle', async (req, res) => {
    try {
        const result = await updateContractVolume();
        res.json(result);
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: 'Erro interno do servidor',
            error: error.message 
        });
    }
});

app.get('/api/contract-data', async (req, res) => {
    try {
        const currentVolume = await contract.currentSearchVolume();
        res.json({
            currentVolume: parseInt(currentVolume),
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: 'Erro ao obter dados do contrato',
            error: error.message 
        });
    }
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`🚀 Servidor oracle rodando na porta ${PORT}`);
});

// Configuração do agendamento
console.log('🚀 Iniciando serviço de atualização de volume de buscas...');
console.log('📝 Agenda: Execução a cada 6 horas (0 */6 * * *)');

// Verificar saldo inicial
async function checkBalance() {
    try {
        const balance = await provider.getBalance(wallet.address);
        console.log(`💰 Saldo atual: ${ethers.formatEther(balance)} BNB`);
        
        if (balance === 0n) {
            console.error('💸 Saldo zerado. Obtenha BNB de teste:');
            console.error('🌐 https://testnet.binance.org/faucet-smart');
        }
    } catch (error) {
        console.error('❌ Erro ao verificar saldo:', error.message);
    }
}

// Executar verificações iniciais
setTimeout(async () => {
    await checkBalance();
}, 2000);

// Agendar para executar a cada 6 horas
cron.schedule('0 */6 * * *', () => {
    console.log('\n⏰ Execução agendada iniciada...');
    updateContractVolume();
});

// Manipulação de encerramento gracioso
process.on('SIGINT', () => {
    console.log('\n🛑 Encerrando serviço...');
    process.exit(0);
});