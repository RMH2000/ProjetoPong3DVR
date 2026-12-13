
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { GoogleGenAI } from '@google/genai';

const app = express();
const PORT = process.env.PORT || 3000;

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const parametrosPermitidos = {
    velocidadeBola: { minimo: 1, maximo: 20 },
    larguraEscudo: { minimo: 0.5, maximo: 4 },
    alturaEscudo: { minimo: 0.5, maximo: 3 },
    velocidadeIA: { minimo: 1, maximo: 15 },
    tempoReacaoIA: { minimo: 0, maximo: 2 }
};

app.use(cors({
    origin: [
        'https://rmh2000.github.io',
        'http://localhost:5500',
        'http://127.0.0.1:5500'
    ]
}));

app.use(express.json());

app.get('/', (req, res) => {
    res.send('Servidor do Pong funcionando!');
});

app.post('/api/modificar', async (req, res) => {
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
- velocidadeBola: número entre 1 e 20.
- larguraEscudo: número entre 0.5 e 4.
- alturaEscudo: número entre 0.5 e 3.
- velocidadeIA: número entre 1 e 15.
- tempoReacaoIA: número entre 0 e 2.

Não invente outros parâmetros.
Não inclua código.
Não altere parâmetros que não foram solicitados.
Se o pedido não tiver relação com as configurações do jogo,
retorne alteracoes como objeto vazio.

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
                                }
                            }
                        }
                    },
                    required: ['mensagem', 'alteracoes']
                }
            }
        });

        const resultado = JSON.parse(resposta.text);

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
            erro: 'Não foi possível consultar o Gemini.'
        });
    }
});

app.listen(PORT, () => {
    console.log(`Servidor funcionando na porta ${PORT}`);
});
