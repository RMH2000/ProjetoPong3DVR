
AFRAME.registerComponent('pong', {

    init: function () {

        this.bola = document.querySelector('#bola');
        this.jogador = document.querySelector('#raqueteJogador');
        this.adversario = document.querySelector('#raqueteAdversaria');
        this.mensagem = document.querySelector('#mensagem');

        // Endereço do servidor Gemini
        this.API_URL = 'https://SEU-SERVIDOR.onrender.com';

        // Limites da arena
        this.limiteX = 4.75;
        this.limiteYMin = 0.25;
        this.limiteYMax = 5.75;

        // Posição inicial da bola
        this.posicao = {
            x: 0,
            y: 3,
            z: 0
        };

        // Velocidade da bola
        this.velocidade = 5;
        this.velocidadeMaxima = 20;
        this.velocidadeMinima = 1;
        this.fatorAceleracao = 1.10;

        // Tamanho das raquetes
        this.larguraEscudo = 3;
        this.alturaEscudo = 1.8;

        this.sortearDirecao();

        // Controles
        this.teclas = {};

        this.teclaPressionada = (evento) => {

            this.teclas[evento.key] = true;

            if (
                evento.key.toLowerCase() === 'v' &&
                this.estado === 'aguardandoResposta'
            ) {
                this.ouvirConfirmacao();
            }

        };

        this.teclaSolta = (evento) => {
            this.teclas[evento.key] = false;
        };

        window.addEventListener('keydown', this.teclaPressionada);
        window.addEventListener('keyup', this.teclaSolta);

        // Melhor de cinco
        this.pontosJogador = 0;
        this.pontosIA = 0;
        this.maximoPontos = 3;

        this.rodada = 1;

        // Estado do jogo
        this.estado = 'jogando';

        // Velocidade da raquete do jogador
        this.velocidadeRaquete = 12;

        this.posicaoJogador = {
            x: 0,
            y: 3
        };

        // Inteligência artificial
        this.velocidadeIA = 7;

        this.posicaoIA = {
            x: 0,
            y: 3
        };

        // Tempo de reação da IA
        this.tempoReacaoIA = 0;
        this.contadorReacaoIA = 0;

        // Buffer de reação da IA
        this.bufferIA = 0;
        this.aumentoBufferIA = 0.04;
        this.bufferMaximoIA = 0.8;

        this.reagindoIA = false;

        // Reconhecimento de voz
        this.ReconhecimentoVoz =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        this.reconhecedor = null;

        this.mensagem.setAttribute(
            'value',
            'Use as setas para movimentar sua raquete.'
        );

    },

    sortearDirecao: function () {

        const sinalZ = Math.random() < 0.5 ? -1 : 1;

        this.direcao = {
            x: (Math.random() * 2) - 1,
            y: (Math.random() * 2) - 1,
            z: sinalZ
        };

        this.normalizarDirecao();

    },

    normalizarDirecao: function () {

        const tamanho = Math.sqrt(
            this.direcao.x ** 2 +
            this.direcao.y ** 2 +
            this.direcao.z ** 2
        );

        this.direcao.x /= tamanho;
        this.direcao.y /= tamanho;
        this.direcao.z /= tamanho;

    },

    tick: function (tempo, delta) {

        if (this.estado !== 'jogando') return;

        const dt = Math.min(delta / 1000, 0.05);

        this.movimentarRaquete(dt);
        this.movimentarIA(dt);
        this.movimentarBola(dt);

    },

    movimentarRaquete: function (dt) {

        if (this.teclas['ArrowLeft']) {
            this.posicaoJogador.x -= this.velocidadeRaquete * dt;
        }

        if (this.teclas['ArrowRight']) {
            this.posicaoJogador.x += this.velocidadeRaquete * dt;
        }

        if (this.teclas['ArrowUp']) {
            this.posicaoJogador.y += this.velocidadeRaquete * dt;
        }

        if (this.teclas['ArrowDown']) {
            this.posicaoJogador.y -= this.velocidadeRaquete * dt;
        }

        this.posicaoJogador.x = Math.max(
            -3.2,
            Math.min(3.2, this.posicaoJogador.x)
        );

        this.posicaoJogador.y = Math.max(
            1.2,
            Math.min(4.8, this.posicaoJogador.y)
        );

        this.jogador.setAttribute('position', {
            x: this.posicaoJogador.x,
            y: this.posicaoJogador.y,
            z: 10
        });

    },

    movimentarIA: function (dt) {

        if (this.direcao.z >= 0) {
            this.reagindoIA = false;
            this.contadorReacaoIA = 0;
            return;
        }

        if (!this.reagindoIA) {
            this.reagindoIA = true;

            this.contadorReacaoIA =
                this.tempoReacaoIA + this.bufferIA;
        }

        if (this.contadorReacaoIA > 0) {
            this.contadorReacaoIA -= dt;
            return;
        }

        const distanciaZ = this.posicao.z - (-9.8);

        const tempoImpacto = distanciaZ / (
            -this.direcao.z * this.velocidade
        );

        const alvoX = this.preverCoordenada(
            this.posicao.x,
            this.direcao.x * this.velocidade,
            tempoImpacto,
            -this.limiteX + 0.2,
            this.limiteX - 0.2
        );

        const alvoY = this.preverCoordenada(
            this.posicao.y,
            this.direcao.y * this.velocidade,
            tempoImpacto,
            this.limiteYMin + 0.2,
            this.limiteYMax - 0.2
        );

        const diferencaX = alvoX - this.posicaoIA.x;
        const diferencaY = alvoY - this.posicaoIA.y;

        const distancia = Math.sqrt(
            diferencaX ** 2 +
            diferencaY ** 2
        );

        if (distancia > 0) {

            const movimento = Math.min(
                this.velocidadeIA * dt,
                distancia
            );

            this.posicaoIA.x +=
                (diferencaX / distancia) * movimento;

            this.posicaoIA.y +=
                (diferencaY / distancia) * movimento;

        }

        this.posicaoIA.x = Math.max(
            -3.2,
            Math.min(3.2, this.posicaoIA.x)
        );

        this.posicaoIA.y = Math.max(
            1.2,
            Math.min(4.8, this.posicaoIA.y)
        );

        this.adversario.setAttribute('position', {
            x: this.posicaoIA.x,
            y: this.posicaoIA.y,
            z: -10
        });

    },

    preverCoordenada: function (
        posicao,
        velocidade,
        tempo,
        minimo,
        maximo
    ) {

        const tamanho = maximo - minimo;
        const periodo = tamanho * 2;

        let previsao =
            posicao - minimo + velocidade * tempo;

        previsao = ((previsao % periodo) + periodo) % periodo;

        if (previsao > tamanho) {
            previsao = periodo - previsao;
        }

        return minimo + previsao;

    },

    movimentarBola: function (dt) {

        const raio = 0.2;

        this.posicao.x += this.direcao.x * this.velocidade * dt;
        this.posicao.y += this.direcao.y * this.velocidade * dt;
        this.posicao.z += this.direcao.z * this.velocidade * dt;

        // Parede direita
        if (this.posicao.x >= this.limiteX - raio) {
            this.posicao.x = this.limiteX - raio;
            this.direcao.x *= -1;
            this.acelerar();
        }

        // Parede esquerda
        if (this.posicao.x <= -this.limiteX + raio) {
            this.posicao.x = -this.limiteX + raio;
            this.direcao.x *= -1;
            this.acelerar();
        }

        // Teto
        if (this.posicao.y >= this.limiteYMax - raio) {
            this.posicao.y = this.limiteYMax - raio;
            this.direcao.y *= -1;
            this.acelerar();
        }

        // Chão
        if (this.posicao.y <= this.limiteYMin + raio) {
            this.posicao.y = this.limiteYMin + raio;
            this.direcao.y *= -1;
            this.acelerar();
        }

        // Escudo adversário
        if (
            this.direcao.z < 0 &&
            this.posicao.z <= -9.8
        ) {

            if (this.colidirRaquete(this.adversario)) {
                this.posicao.z = -9.8;
                this.refletirRaquete(this.adversario);

            } else if (this.posicao.z <= -15.8) {
                this.finalizarRodada('jogador');
            }

        }

        // Escudo do jogador
        if (
            this.direcao.z > 0 &&
            this.posicao.z >= 9.8
        ) {

            if (this.colidirRaquete(this.jogador)) {
                this.posicao.z = 9.8;
                this.refletirRaquete(this.jogador);

            } else if (this.posicao.z >= 15.8) {
                this.finalizarRodada('ia');
            }

        }

        this.bola.setAttribute('position', this.posicao);

    },

    colidirRaquete: function (raquete) {

        const posicaoRaquete = raquete.getAttribute('position');

        return (
            Math.abs(this.posicao.x - posicaoRaquete.x) <=
                this.larguraEscudo / 2 + 0.2 &&

            Math.abs(this.posicao.y - posicaoRaquete.y) <=
                this.alturaEscudo / 2 + 0.2
        );

    },

    refletirRaquete: function (raquete) {

        const posicaoRaquete = raquete.getAttribute('position');

        const desvioX =
            (this.posicao.x - posicaoRaquete.x) * 0.15;

        const desvioY =
            (this.posicao.y - posicaoRaquete.y) * 0.15;

        this.direcao.z *= -1;

        this.direcao.x += desvioX;
        this.direcao.y += desvioY;

        this.normalizarDirecao();

        this.alterarVelocidade();

        if (raquete === this.jogador) {

            this.bufferIA = Math.min(
                this.bufferIA + this.aumentoBufferIA,
                this.bufferMaximoIA
            );

        }

    },

    alterarVelocidade: function () {

        const variacao =
            (Math.floor(Math.random() * 16) - 5) / 10;

        this.velocidade = Math.max(
            this.velocidadeMinima,
            Math.min(
                this.velocidadeMaxima,
                this.velocidade + variacao
            )
        );

    },

    acelerar: function () {

        this.velocidade = Math.min(
            this.velocidade * this.fatorAceleracao,
            this.velocidadeMaxima
        );

    },

    finalizarRodada: function (vencedor) {

        if (this.estado !== 'jogando') return;

        this.estado = 'pausado';

        if (vencedor === 'jogador') {
            this.pontosJogador++;
        } else {
            this.pontosIA++;
        }

        if (
            this.pontosJogador >= this.maximoPontos ||
            this.pontosIA >= this.maximoPontos
        ) {

            this.estado = 'fim';

            const resultado =
                this.pontosJogador > this.pontosIA
                    ? 'VOCÊ VENCEU!'
                    : 'GAME OVER!';

            this.mensagem.setAttribute(
                'value',
                resultado +
                '\nPlacar: ' +
                this.pontosJogador +
                ' x ' +
                this.pontosIA
            );

            return;

        }

        this.rodada++;

        if (vencedor === 'ia') {

            this.estado = 'aguardandoResposta';

            this.mensagem.setAttribute(
                'value',
                'Você perdeu a rodada!\n' +
                'Deseja modificar alguma configuração?\n' +
                'Pressione V para responder por voz.'
            );

            this.falar(
                'Você perdeu a rodada. Deseja modificar alguma configuração? Pressione V e responda sim ou não.'
            );

        } else {

            this.mensagem.setAttribute(
                'value',
                'Você ganhou a rodada!\n' +
                'Placar: ' +
                this.pontosJogador +
                ' x ' +
                this.pontosIA +
                '\nPróxima rodada...'
            );

            setTimeout(() => {
                this.iniciarProximaRodada();
            }, 2000);

        }

    },

    iniciarProximaRodada: function () {

        if (this.estado === 'fim') return;

        this.posicao = {
            x: 0,
            y: 3,
            z: 0
        };

        this.bola.setAttribute('position', this.posicao);

        this.posicaoJogador = {
            x: 0,
            y: 3
        };

        this.posicaoIA = {
            x: 0,
            y: 3
        };

        this.jogador.setAttribute('position', '0 3 10');
        this.adversario.setAttribute('position', '0 3 -10');

        this.bufferIA = 0;
        this.reagindoIA = false;
        this.contadorReacaoIA = 0;

        this.sortearDirecao();

        this.estado = 'jogando';

        this.mensagem.setAttribute(
            'value',
            'Rodada ' + this.rodada +
            '\nPlacar: ' +
            this.pontosJogador +
            ' x ' +
            this.pontosIA
        );

    },

    falar: function (texto, callback) {

        if (!('speechSynthesis' in window)) {
            if (callback) callback();
            return;
        }

        window.speechSynthesis.cancel();

        const fala = new SpeechSynthesisUtterance(texto);

        fala.lang = 'pt-BR';
        fala.rate = 1;

        if (callback) {
            fala.onend = callback;
        }

        window.speechSynthesis.speak(fala);

    },

    ouvirConfirmacao: function () {

        if (!this.ReconhecimentoVoz) {

            this.mensagem.setAttribute(
                'value',
                'Reconhecimento de voz não disponível neste navegador.'
            );

            return;

        }

        this.mensagem.setAttribute(
            'value',
            'Estou ouvindo. Responda sim ou não.'
        );

        this.reconhecedor = new this.ReconhecimentoVoz();

        this.reconhecedor.lang = 'pt-BR';
        this.reconhecedor.interimResults = false;
        this.reconhecedor.maxAlternatives = 1;

        this.reconhecedor.onresult = (evento) => {

            const resposta = evento.results[0][0].transcript
                .toLowerCase()
                .trim();

            if (
                resposta.includes('sim') ||
                resposta.includes('quero')
            ) {

                this.mensagem.setAttribute(
                    'value',
                    'Diga o que deseja modificar.'
                );

                this.falar(
                    'Diga o que deseja modificar.',
                    () => this.ouvirPedido()
                );

            } else if (
                resposta.includes('não') ||
                resposta.includes('nao')
            ) {

                this.falar('Continuando para a próxima rodada.');

                this.iniciarProximaRodada();

            } else {

                this.mensagem.setAttribute(
                    'value',
                    'Não entendi. Pressione V para tentar novamente.'
                );

            }

        };

        this.reconhecedor.onerror = () => {

            this.mensagem.setAttribute(
                'value',
                'Não consegui ouvir. Pressione V para tentar novamente.'
            );

        };

        this.reconhecedor.start();

    },

    ouvirPedido: function () {

        if (!this.ReconhecimentoVoz) return;

        this.mensagem.setAttribute(
            'value',
            'Estou ouvindo seu pedido...'
        );

        this.reconhecedor = new this.ReconhecimentoVoz();

        this.reconhecedor.lang = 'pt-BR';
        this.reconhecedor.interimResults = false;
        this.reconhecedor.maxAlternatives = 1;

        this.reconhecedor.onresult = (evento) => {

            const pedido = evento.results[0][0].transcript;

            this.mensagem.setAttribute(
                'value',
                'Analisando seu pedido...'
            );

            this.consultarGemini(pedido);

        };

        this.reconhecedor.onerror = () => {

            this.mensagem.setAttribute(
                'value',
                'Não consegui ouvir seu pedido. Pressione V para tentar novamente.'
            );

        };

        this.reconhecedor.start();

    },

    consultarGemini: async function (pedido) {

        try {

            const resposta = await fetch(
                this.API_URL + '/api/modificar',
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({
                        pedido: pedido
                    })
                }
            );

            if (!resposta.ok) {
                throw new Error('Erro na comunicação com o servidor.');
            }

            const resultado = await resposta.json();

            this.aplicarAlteracoes(resultado.alteracoes);

            this.mensagem.setAttribute(
                'value',
                resultado.mensagem +
                '\nPróxima rodada...'
            );

            this.falar(resultado.mensagem);

            setTimeout(() => {
                this.iniciarProximaRodada();
            }, 2500);

        } catch (erro) {

            console.error(erro);

            this.mensagem.setAttribute(
                'value',
                'Não foi possível consultar o Gemini.\n' +
                'Verifique o servidor e tente novamente.'
            );

            this.falar(
                'Não foi possível consultar o assistente.'
            );

            setTimeout(() => {
                this.iniciarProximaRodada();
            }, 3000);

        }

    },

    aplicarAlteracoes: function (alteracoes) {

        if (!alteracoes) return;

        // Velocidade da bola
        if (typeof alteracoes.velocidadeBola === 'number') {

            this.velocidade = Math.max(
                1,
                Math.min(20, alteracoes.velocidadeBola)
            );

        }

        // Tamanho das raquetes
        if (typeof alteracoes.larguraEscudo === 'number') {

            this.larguraEscudo = Math.max(
                0.5,
                Math.min(4, alteracoes.larguraEscudo)
            );

        }

        if (typeof alteracoes.alturaEscudo === 'number') {

            this.alturaEscudo = Math.max(
                0.5,
                Math.min(3, alteracoes.alturaEscudo)
            );

        }

        this.jogador.setAttribute(
            'geometry',
            'width',
            this.larguraEscudo
        );

        this.adversario.setAttribute(
            'geometry',
            'width',
            this.larguraEscudo
        );

        this.jogador.setAttribute(
            'geometry',
            'height',
            this.alturaEscudo
        );

        this.adversario.setAttribute(
            'geometry',
            'height',
            this.alturaEscudo
        );

        // Velocidade da IA
        if (typeof alteracoes.velocidadeIA === 'number') {

            this.velocidadeIA = Math.max(
                1,
                Math.min(15, alteracoes.velocidadeIA)
            );

        }

        // Tempo de reação da IA
        if (typeof alteracoes.tempoReacaoIA === 'number') {

            this.tempoReacaoIA = Math.max(
                0,
                Math.min(2, alteracoes.tempoReacaoIA)
            );

        }

    },

    remove: function () {

        window.removeEventListener(
            'keydown',
            this.teclaPressionada
        );

        window.removeEventListener(
            'keyup',
            this.teclaSolta
        );

        if (this.reconhecedor) {
            this.reconhecedor.abort();
        }

        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }

    }

});
