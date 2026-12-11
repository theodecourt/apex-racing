# APEX Racing · GP Serra Azul

[Jogar no navegador](https://theodecourt.github.io/apex-racing/)

Corrida 3D de monopostos em um circuito fictício de 2,18 km. Dispute 3, 8 ou 16 voltas contra sete adversários. Escolha pista seca, chuva ou clima variável. O modo **Treino de pit stop** permite rever a troca das quatro rodas em câmera lenta.

## Pilotagem

| Tecla | Ação |
| --- | --- |
| WASD ou setas | Acelerar, frear e virar |
| Shift | Usar energia do ERS |
| C | Trocar a câmera |
| T | Selecionar o próximo composto |
| B | Pedir ou cancelar a parada |
| V | Rever os últimos segundos |
| P | Pausar e consultar a telemetria |
| H | Mostrar ou ocultar o painel |
| R | Reiniciar a prova |

Use o botão **Box** para conferir a recomendação de pneus. Após a confirmação, o jogo assume a entrada, aplica o limitador de 80 km/h e devolve o controle na saída. Nas provas de 8 ou 16 voltas no seco, use dois compostos diferentes para evitar a penalidade de 25 segundos. O desgaste é acelerado para a duração das provas.

## Rodar localmente

Com Python 3 instalado, execute `npm start` a partir da raiz e acesse [localhost:8080](http://localhost:8080/). O navegador precisa oferecer WebGL 2. O jogo pronto em `docs/` funciona sem instalar os pacotes de desenvolvimento.

## Desenvolvimento e publicação

Use Node.js 20 ou superior e npm.

```sh
npm ci
npm run build
npm start
```

- `src/` contém a interface, a renderização, a física, a estratégia e a equipe de boxes. As seções JavaScript compartilham escopo e são reunidas na ordem de `src/order.json`.
- `docs/assets/` contém os panoramas e a textura da arquibancada. Os caminhos são relativos à página.
- `build.mjs` gera `docs/index.html` com o código empacotado, o CSS e o aviso de licença do Three.js.

O GitHub Pages serve a pasta `docs/` na branch `main`. Após editar o código, gere a página e inclua o arquivo atualizado no commit. Não edite o HTML gerado diretamente.

O jogo guarda o melhor tempo no armazenamento local do navegador. Não há servidor de pontuações.
