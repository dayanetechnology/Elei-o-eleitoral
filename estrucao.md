# Eleição Brasil 2026 — Código para VS Code

## Estrutura de Arquivos

```
eleicao_brasil_2026/
├── index.html        ← Página principal
├── style.css         ← Estilos visuais
├── script.js         ← Lógica de votação, som e cronômetro
├── urna_som.wav      ← Som da urna eletrônica
├── img/
│   ├── brasil.jpg    ← Imagem de fundo do hero
│   ├── candidato1.png ← João Silva
│   ├── candidato2.png ← Maria Costa
│   ├── candidato3.png ← Pedro Alves
│   ├── candidato4.png ← Ana Lima
│   └── candidato5.png ← Carlos Souza
└── INSTRUÇÕES.md     ← Este arquivo
```

## Como Usar

### Testar localmente

1. Abra a pasta no VS Code
2. Instale a extensão **Live Server**
3. Clique com botão direito no `index.html` → **Open with Live Server**

### Personalizar o tempo da eleição

No arquivo `script.js`, na primeira linha:

```javascript
const DURACAO_MINUTOS = 30; // ALTERE AQUI o tempo da eleição em minutos
```

Troque `30` pelo tempo desejado.
estr
### Substituir as imagens

Coloque suas imagens na pasta `img/` com os nomes indicados acima.

## Funcionalidades

| Funcionalidade | Descrição |
|---|---|
| Som de urna | Beep descendente ao confirmar o voto |
| Cronômetro | Contagem regressiva exibida no header e no hero |
| Cor dinâmica | Verde → amarelo → vermelho conforme o tempo diminui |
| Alerta 1 minuto | Notificação quando falta 1 minuto |
| Bloqueio automático | Botões bloqueados quando o tempo acaba |
| Som de encerramento | 3 beeps ao encerrar a eleição |
| Sincronização | Votos sincronizados entre abas do navegador |
| Fallback de áudio | Se o arquivo .wav não carregar, gera beep via Web Audio API |

## Sem dependências

Nenhum framework, biblioteca ou pacote externo. Funciona direto no navegador.
