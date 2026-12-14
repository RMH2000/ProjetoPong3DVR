
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { GoogleGenAI } from '@google/genai';

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY não foi configurada.');
}

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

app.set('trust proxy', 1);

const parametrosPermitidos = {
    velocidadeBola: { minimo: 1, maximo: 20 },
    tamanhoBola: { minimo: 0.2, maximo: 1.2 },
    tamanhoParedes: { minimo: 0.5, maximo: 2 },
    larguraEscudo: { minimo: 0.5, maximo: 4 },
    alturaEscudo: { minimo: 0.5, maximo: 3 },
    velocidadeIA: { minimo: 1, maximo: 15 },
    tempoReacaoIA: { minimo: 0, maximo: 2 },
    bufferMaximoIA: { minimo: 0, maximo: 2 }
};

app.use(cors({
    origin: [
        'https://rmh2000.github.io',
        'http://localhost:5500',
        'http://127.0.0.1:5500'
    ]
}));

app.use(express.json({
    limit: '10kb'
}));

// Limita a quantidade de pedidos por endereço IP.
const limiteRequisicoes = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        erro: 'Muitas solicitações. Aguarde alguns minutos.'
    }
});

app.get('/', (req, res) => {
    res.send('Servidor do Pong funcionando!');
});

function esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function erro503(erro) {
    return (
        erro.status === 503 ||
        erro.code === 503 ||
        String(erro.message).includes('503')
    );
}

async function consultarGemini(pedido) {

    for (let tentativa = 1; tentativa <= 3; tentativa++) {

        try {

            const resposta = await ai.models.generateContent({
                model: 'gemini-3.8-flash',

                contents: `
Você é um assistente que modifica configurações de um jogo Pong 3D.

O jogador fez este pedido:
"${pedido}"

Interprete o pedido e retorne somente um JSON com:
- mensagem: confirmação curta em português.
- alteracoes: objeto contendo somente os parâmetros solicitados.

Parâmetros permitidos:

- velocidadeBola: velocidade da bola, entre 1 e 20.
- tamanhoBola: tamanho da bola, entre 0.2 e 1.2.
- tamanhoParedes: escala das paredes, entre 0.5 e 2.
- larguraEscudo: largura dos escudos, entre 0.5 e 4.
- alturaEscudo: altura dos escudos, entre 0.5 e 3.
- velocidadeIA: velocidade de movimentação da IA, entre 1 e 15.
- tempoReacaoIA: tempo de reação da IA, entre 0 e 2.
- bufferMaximoIA: atraso máximo acumulado da IA, entre 0 e 2.

Orientações:
- O jogador pode pedir para aumentar ou diminuir qualquer parâmetro.
- Para aumentar o tamanho da bola, aumente tamanhoBola.
- Para diminuir o tamanho da bola, diminua tamanhoBola.
- Para aumentar as paredes, aumente tamanhoParedes.
- Para diminuir as paredes, diminua tamanhoParedes.
- Para piorar a IA, aumente bufferMaximoIA ou tempoReacaoIA.
- Para melhorar a IA, diminua bufferMaximoIA ou tempoReacaoIA.
- A velocidadeIA controla a velocidade de movimentação da IA.
- Não altere parâmetros que não foram solicitados.
- Não invente outros parâmetros.
- Não inclua código.
- Se o pedido não tiver relação com as configurações, retorne alteracoes como objeto vazio.
- Considere os valores atuais como referência apenas quando forem informados. Não invente valores atuais.

Retorne somente JSON.
                `,

                config: {
                    responseMimeType: 'application/json',

                    responseJsonSchema: {
                        type: 'OBJECT',

                        properties: {
                            mensagem: {
                                type: 'STRING'
                            },

                            alteracoes: {
                                type: 'OBJECT',

                                properties: {
                                    velocidadeBola: {
                                        type: 'NUMBER'
                                    },
                                    tamanhoBola: {
                                        type: 'NUMBER'
                                    },
                                    tamanhoParedes: {
                                        type: 'NUMBER'
                                    },
                                    larguraEscudo: {
                                        type: 'NUMBER'
                                    },
                                    alturaEscudo: {
                                        type: 'NUMBER'
                                    },
                                    velocidadeIA: {
                                        type: 'NUMBER'
                                    },
                                    tempoReacaoIA: {
                                        type: 'NUMBER'
                                    },
                                    bufferMaximoIA: {
                                        type: 'NUMBER'
                                    }
                                }
                            }
                        },

                        required: ['mensagem', 'alteracoes']
                    }
                }
            });

            return JSON.parse(resposta.text);

        } catch (erro) {

            console.error(
                `Tentativa ${tentativa} falhou:`,
                erro.message
            );

            if (!erro503(erro) || tentativa === 3) {
                throw erro;
            }

            const intervalo = tentativa * 2000;

            console.log(
                `Gemini sobrecarregado. Nova tentativa em ${intervalo / 1000} segundos...`
            );

            await esperar(intervalo);
        }
    }
}

app.post('/api/modificar', limiteRequisicoes, async (req, res) => {

    try {

        const pedido = req.body?.pedido;

        if (
            typeof pedido !== 'string' ||
            pedido.trim().length === 0 ||
            pedido.length > 500
        ) {
            return res.status(400).json({
                erro: 'Pedido inválido.'
            });
        }

        const resultado = await consultarGemini(pedido);

        const alteracoesValidadas = {};

        for (const [nome, valor] of Object.entries(resultado.alteracoes || {})) {

            const regra = parametrosPermitidos[nome];

            if (
                regra &&
                typeof valor === 'number' &&
                Number.isFinite(valor) &&
                valor >= regra.minimo &&
                valor <= regra.maximo
            ) {
                alteracoesValidadas[nome] = valor;
            }
        }

        res.json({
            mensagem: resultado.mensagem || 'Pedido analisado.',
            alteracoes: alteracoesValidadas
        });

    } catch (erro) {

        console.error('Erro ao consultar Gemini:', erro);

        res.status(500).json({
            erro: 'Não foi possível consultar o Gemini após as tentativas.'
        });
    }
});

app.listen(PORT, () => {
    console.log(`Servidor funcionando na porta ${PORT}`);
});
