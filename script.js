const cells = document.querySelectorAll('.cell');
const statusText = document.getElementById('status');
const resetBtn = document.getElementById('reset-btn');
const modeSelect = document.getElementById('game-mode');
const powerupsContainer = document.getElementById('powerups-container');

const scoreXEl = document.getElementById('score-x');
const scoreOEl = document.getElementById('score-o');
const scoreDrawEl = document.getElementById('score-draw');

// Botões de Power-up
const btnBomb = document.getElementById('btn-bomb');
const btnLock = document.getElementById('btn-lock');
const btnTurn = document.getElementById('btn-turn');
const btnConvert = document.getElementById('btn-convert');

let boardState = ['', '', '', '', '', '', '', '', ''];
let currentPlayer = 'X';
let isGameActive = true;
let scores = { X: 0, O: 0, draw: 0 };
let movesHistory = { X: [], O: [] };

// Variáveis do Modo Caos
let activePowerup = null; 
let lockedCellIndex = null;
let extraTurnActive = false; // Controle da jogada dupla

let powerups = {
  X: { bomb: true, lock: true, turn: true, convert: true },
  O: { bomb: true, lock: true, turn: true, convert: true }
};

const winPatterns = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

function handleCellClick(e) {
  const cell = e.target;
  const index = parseInt(cell.getAttribute('data-index'));

  // Trava o clique se o jogo acabou ou a casa está com cadeado
  if (!isGameActive || index === lockedCellIndex) return;

  const opponent = currentPlayer === 'X' ? 'O' : 'X';
  const mode = modeSelect.value;

  // --- TRAPAÇAS DO MODO CAOS ---
  if (mode === 'chaos' && activePowerup) {
    if (activePowerup === 'bomb') {
      if (boardState[index] !== opponent) {
        alert("A bomba só pode ser usada em peças do ADVERSÁRIO!");
        return;
      }
      clearCell(index);
      consumePowerup('bomb');
      finishTurn();
      return;
    }

    if (activePowerup === 'lock') {
      if (boardState[index] !== '') {
        alert("Você só pode bloquear casas VAZIAS!");
        return;
      }
      lockedCellIndex = index;
      cell.classList.add('locked');
      consumePowerup('lock');
      
      // Passa a vez sem chamar o finishTurn para não limpar o cadeado imediatamente
      if (extraTurnActive) {
        extraTurnActive = false;
        statusText.textContent = `⚡ Jogada Extra! Vez do jogador: ${currentPlayer}`;
      } else {
        currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
        statusText.textContent = `Vez do jogador: ${currentPlayer}`;
      }
      updatePowerupUI();
      return;
    }

    if (activePowerup === 'convert') {
      if (boardState[index] !== opponent) {
        alert("A corrupção só funciona em peças do ADVERSÁRIO!");
        return;
      }
      boardState[index] = currentPlayer;
      cell.textContent = currentPlayer;
      cell.className = `cell ${currentPlayer.toLowerCase()}`;
      consumePowerup('convert');
      checkResult();
      return;
    }
  }

  // --- JOGADA NORMAL ---
  if (boardState[index] !== '') return;

  if (mode === 'infinite') {
    if (movesHistory[currentPlayer].length === 3) {
      const oldestIndex = movesHistory[currentPlayer].shift();
      clearCell(oldestIndex);
    }
    movesHistory[currentPlayer].push(index);
  }

  boardState[index] = currentPlayer;
  cell.textContent = currentPlayer;
  cell.classList.add(currentPlayer.toLowerCase());

  if (mode === 'infinite') updateOldestVisuals();

  checkResult();
}

function clearCell(index) {
  boardState[index] = '';
  const cell = document.querySelector(`.cell[data-index="${index}"]`);
  cell.textContent = '';
  cell.className = 'cell';
}

function activatePowerup(type) {
  if (!isGameActive || modeSelect.value !== 'chaos') return;
  if (!powerups[currentPlayer][type]) return;

  // Pular Turno é ativado imediatamente, os outros esperam clique no tabuleiro
  if (type === 'turn') {
    powerups[currentPlayer].turn = false;
    extraTurnActive = true;
    statusText.textContent = `⚡ ${currentPlayer} usou Pular Turno! Faça sua 1ª jogada!`;
    updatePowerupUI();
    return;
  }

  if (activePowerup === type) {
    activePowerup = null; // Desmarca se clicar de novo
  } else {
    activePowerup = type;
  }
  updatePowerupUI();
}

function consumePowerup(type) {
  powerups[currentPlayer][type] = false;
  activePowerup = null;
}

function updatePowerupUI() {
  if (modeSelect.value !== 'chaos') {
    powerupsContainer.style.display = 'none';
    return;
  }
  powerupsContainer.style.display = 'block';

  const p = powerups[currentPlayer];
  btnBomb.disabled = !p.bomb;
  btnLock.disabled = !p.lock;
  btnTurn.disabled = !p.turn;
  btnConvert.disabled = !p.convert;

  btnBomb.classList.toggle('active', activePowerup === 'bomb');
  btnLock.classList.toggle('active', activePowerup === 'lock');
  btnConvert.classList.toggle('active', activePowerup === 'convert');
}

function updateOldestVisuals() {
  cells.forEach(c => c.classList.remove('oldest'));
  const nextPlayer = currentPlayer === 'X' ? 'O' : 'X';
  if (movesHistory[nextPlayer].length === 3) {
    const oldestIndex = movesHistory[nextPlayer][0];
    document.querySelector(`.cell[data-index="${oldestIndex}"]`)?.classList.add('oldest');
  }
}

function checkResult() {
  let roundWon = false;

  for (let pattern of winPatterns) {
    const [a, b, c] = pattern;
    if (boardState[a] !== '' && boardState[a] === boardState[b] && boardState[a] === boardState[c]) {
      roundWon = true;
      break;
    }
  }

  if (roundWon) {
    statusText.textContent = `Jogador ${currentPlayer} Venceu!`;
    scores[currentPlayer]++;
    updateScores();
    isGameActive = false;
    cells.forEach(c => c.classList.remove('oldest'));
    return;
  }

  if (modeSelect.value === 'classic' && !boardState.includes('')) {
    statusText.textContent = 'Empate!';
    scores.draw++;
    updateScores();
    isGameActive = false;
    return;
  }

  finishTurn();
}

// Essa é a função que controla a troca de jogador e os efeitos
function finishTurn() {
  // Limpa o cadeado quando alguém termina a jogada
  if (lockedCellIndex !== null) {
    const lockedCell = document.querySelector(`.cell[data-index="${lockedCellIndex}"]`);
    if (lockedCell) lockedCell.classList.remove('locked');
    lockedCellIndex = null;
  }

  // Se o Pular Turno estiver ativo, a vez não passa para o oponente
  if (extraTurnActive) {
    extraTurnActive = false;
    statusText.textContent = `⚡ Jogada Extra! Vez do jogador: ${currentPlayer}`;
    activePowerup = null;
    updatePowerupUI();
    return;
  }

  // Comportamento normal: passa a vez
  currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
  statusText.textContent = `Vez do jogador: ${currentPlayer}`;
  activePowerup = null;
  updatePowerupUI();
}

function updateScores() {
  scoreXEl.textContent = scores.X;
  scoreOEl.textContent = scores.O;
  scoreDrawEl.textContent = scores.draw;
}

function resetBoard() {
  boardState = ['', '', '', '', '', '', '', '', ''];
  movesHistory = { X: [], O: [] };
  currentPlayer = 'X';
  isGameActive = true;
  activePowerup = null;
  lockedCellIndex = null;
  extraTurnActive = false; // Reseta o turno duplo

  powerups = {
    X: { bomb: true, lock: true, turn: true, convert: true },
    O: { bomb: true, lock: true, turn: true, convert: true }
  };

  statusText.textContent = `Vez do jogador: ${currentPlayer}`;

  cells.forEach(cell => {
    cell.textContent = '';
    cell.className = 'cell';
  });

  updatePowerupUI();
}

// Event Listeners
cells.forEach(cell => cell.addEventListener('click', handleCellClick));
resetBtn.addEventListener('click', resetBoard);
modeSelect.addEventListener('change', resetBoard);

btnBomb.addEventListener('click', () => activatePowerup('bomb'));
btnLock.addEventListener('click', () => activatePowerup('lock'));
btnTurn.addEventListener('click', () => activatePowerup('turn'));
btnConvert.addEventListener('click', () => activatePowerup('convert'));

updatePowerupUI();
