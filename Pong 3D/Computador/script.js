
AFRAME.registerComponent('pong', {

    init: function () {

        this.bola = document.querySelector('#bola');
        this.jogador = document.querySelector('#raqueteJogador');
        this.adversario = document.querySelector('#raqueteAdversaria');
        this.mensagem = document.querySelector('#mensagem');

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

        this.sortearDirecao();

        // Controles
        this.teclas = {};

        this.teclaPressionada = (evento) => {
            this.teclas[evento.key] = true;
        };

        this.teclaSolta = (evento) => {
            this.teclas[evento.key] = false;
        };

        window.addEventListener('keydown', this.teclaPressionada);
        window.addEventListener('keyup', this.teclaSolta);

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

        // Buffer de reação da IA
        this.bufferIA = 0;
        this.aumentoBufferIA = 0.04;
        this.bufferMaximoIA = 0.8;

        this.tempoReacaoIA = 0;
        this.reagindoIA = false;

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

        // Limites da raquete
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

        // A IA só acompanha a bola quando ela está indo em sua direção
        if (this.direcao.z >= 0) {
            this.reagindoIA = false;
            this.tempoReacaoIA = 0;
            return;
        }

        // Inicia o tempo de reação
        if (!this.reagindoIA) {
            this.reagindoIA = true;
            this.tempoReacaoIA = this.bufferIA;
        }

        // Aguarda o tempo de reação
        if (this.tempoReacaoIA > 0) {
            this.tempoReacaoIA -= dt;
            return;
        }

        // Distância até o escudo adversário
        const distanciaZ = this.posicao.z - (-9.8);

        const tempoImpacto = distanciaZ / (
            -this.direcao.z * this.velocidade
        );

        // Previsão exata da posição de impacto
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
            diferencaX ** 2 + diferencaY ** 2
        );

        // Movimento normal da IA
        if (distancia > 0) {

            const movimento = Math.min(
                this.velocidadeIA * dt,
                distancia
            );

            this.posicaoIA.x += (diferencaX / distancia) * movimento;
            this.posicaoIA.y += (diferencaY / distancia) * movimento;

        }

        // Limites do escudo adversário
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

    preverCoordenada: function (posicao, velocidade, tempo, minimo, maximo) {

        const tamanho = maximo - minimo;
        const periodo = tamanho * 2;

        let previsao = posicao - minimo + velocidade * tempo;

        // Considera as reflexões nas paredes
        previsao = ((previsao % periodo) + periodo) % periodo;

        if (previsao > tamanho) {
            previsao = periodo - previsao;
        }

        return minimo + previsao;

    },

    movimentarBola: function (dt) {

        const raio = 0.2;

        // Movimento da bola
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
                this.estado = 'vitoria';
                this.finalizar('VITORIA!');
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
                this.estado = 'derrota';
                this.finalizar('GAME OVER!');
            }

        }

        this.bola.setAttribute('position', this.posicao);

    },

    colidirRaquete: function (raquete) {

        const posicaoRaquete = raquete.getAttribute('position');

        const largura = 1.7;
        const altura = 1.1;

        return (
            Math.abs(this.posicao.x - posicaoRaquete.x) <= largura &&
            Math.abs(this.posicao.y - posicaoRaquete.y) <= altura
        );

    },

    refletirRaquete: function (raquete) {

        const posicaoRaquete = raquete.getAttribute('position');

        const desvioX = (this.posicao.x - posicaoRaquete.x) * 0.15;
        const desvioY = (this.posicao.y - posicaoRaquete.y) * 0.15;

        this.direcao.z *= -1;

        this.direcao.x += desvioX;
        this.direcao.y += desvioY;

        this.normalizarDirecao();

        // Variação de velocidade
        this.alterarVelocidade();

        // Aumenta o atraso quando o jogador rebate a bola
        if (raquete === this.jogador) {

            this.bufferIA = Math.min(
                this.bufferIA + this.aumentoBufferIA,
                this.bufferMaximoIA
            );

        }

    },

    alterarVelocidade: function () {

        const variacao = (Math.floor(Math.random() * 16) - 5) / 10;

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

    finalizar: function (resultado) {

        this.mensagem.setAttribute('value', resultado);
        this.mensagem.setAttribute('color', '#FFFF00');

    },

    remove: function () {

        window.removeEventListener('keydown', this.teclaPressionada);
        window.removeEventListener('keyup', this.teclaSolta);

    }

});
