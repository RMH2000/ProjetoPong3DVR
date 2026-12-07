AFRAME.registerComponent('pong', {

    init: function () {

        this.bola = document.querySelector('#bola');

        this.escudoEsquerdo = document.querySelector('#escudoEsquerdo');
        this.escudoDireito = document.querySelector('#escudoDireito');

        this.controleEsquerdo = document.querySelector('#controleEsquerdo');
        this.controleDireito = document.querySelector('#controleDireito');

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

        // Posições iniciais dos escudos amigos
        this.posicaoEscudoEsquerdo = {
            x: -1.5,
            y: 3
        };

        this.posicaoEscudoDireito = {
            x: 1.5,
            y: 3
        };

        // Controle de conexão dos dispositivos
        this.controleEsquerdoConectado = false;
        this.controleDireitoConectado = false;

        this.vetorEsquerdo = new AFRAME.THREE.Vector3();
        this.vetorDireito = new AFRAME.THREE.Vector3();

        this.controleEsquerdo.addEventListener(
            'controllerconnected',
            () => {
                this.controleEsquerdoConectado = true;
            }
        );

        this.controleDireito.addEventListener(
            'controllerconnected',
            () => {
                this.controleDireitoConectado = true;
            }
        );

        this.controleEsquerdo.addEventListener(
            'controllerdisconnected',
            () => {
                this.controleEsquerdoConectado = false;
            }
        );

        this.controleDireito.addEventListener(
            'controllerdisconnected',
            () => {
                this.controleDireitoConectado = false;
            }
        );

        // Estado do jogo
        this.estado = 'jogando';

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

        this.atualizarEscudos();
        this.movimentarIA(dt);
        this.movimentarBola(dt);

    },

    atualizarEscudos: function () {

        // Escudo da mão esquerda
        if (this.controleEsquerdoConectado) {

            this.controleEsquerdo.object3D.getWorldPosition(
                this.vetorEsquerdo
            );

            this.posicaoEscudoEsquerdo.x = this.vetorEsquerdo.x;
            this.posicaoEscudoEsquerdo.y = this.vetorEsquerdo.y;

        }

        // Escudo da mão direita
        if (this.controleDireitoConectado) {

            this.controleDireito.object3D.getWorldPosition(
                this.vetorDireito
            );

            this.posicaoEscudoDireito.x = this.vetorDireito.x;
            this.posicaoEscudoDireito.y = this.vetorDireito.y;

        }

        // Limites do escudo esquerdo
        this.posicaoEscudoEsquerdo.x = Math.max(
            -3.8,
            Math.min(3.8, this.posicaoEscudoEsquerdo.x)
        );

        this.posicaoEscudoEsquerdo.y = Math.max(
            1.2,
            Math.min(4.8, this.posicaoEscudoEsquerdo.y)
        );

        // Limites do escudo direito
        this.posicaoEscudoDireito.x = Math.max(
            -3.8,
            Math.min(3.8, this.posicaoEscudoDireito.x)
        );

        this.posicaoEscudoDireito.y = Math.max(
            1.2,
            Math.min(4.8, this.posicaoEscudoDireito.y)
        );

        // Atualiza a posição dos escudos na arena
        this.escudoEsquerdo.setAttribute('position', {
            x: this.posicaoEscudoEsquerdo.x,
            y: this.posicaoEscudoEsquerdo.y,
            z: 10
        });

        this.escudoDireito.setAttribute('position', {
            x: this.posicaoEscudoDireito.x,
            y: this.posicaoEscudoDireito.y,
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

        // Previsão da posição de impacto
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

        // Movimento da IA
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

        // Escudos amigos
        if (
            this.direcao.z > 0 &&
            this.posicao.z >= 9.8
        ) {

            if (this.colidirRaquete(this.escudoEsquerdo)) {

                this.posicao.z = 9.8;
                this.refletirRaquete(this.escudoEsquerdo);

            } else if (this.colidirRaquete(this.escudoDireito)) {

                this.posicao.z = 9.8;
                this.refletirRaquete(this.escudoDireito);

            } else if (this.posicao.z >= 15.8) {

                this.estado = 'derrota';
                this.finalizar('GAME OVER!');

            }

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

        this.bola.setAttribute('position', this.posicao);

    },

    colidirRaquete: function (raquete) {

        const posicaoRaquete = raquete.getAttribute('position');

        let largura = 1.7;
        let altura = 1.1;

        // Os escudos amigos são menores
        if (
            raquete === this.escudoEsquerdo ||
            raquete === this.escudoDireito
        ) {
            largura = 0.8;
            altura = 1.0;
        }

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

        // Aumenta o atraso quando qualquer escudo amigo rebate a bola
        if (
            raquete === this.escudoEsquerdo ||
            raquete === this.escudoDireito
        ) {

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

    }

});