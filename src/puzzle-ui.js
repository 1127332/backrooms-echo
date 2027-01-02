import {
  MASTERMIND_COLORS,
  PAIR_SYMBOLS,
  SIMON_COLORS,
  applyLightClick,
  gardenSolved,
  mastermindScore,
  pipesConnected,
  pourTransition,
  rotatePipeMask,
} from '../shared/puzzles.js';
import { TASK_INFO } from '../shared/config.js';

const META = {
  lightsout: {
    kicker: 'PUZZLE 01 · 连锁配电',
    title: '合上全部电闸',
    intro: '九格配电盘被接成了联动线路：每按下一格，它自己和上下左右相邻的电闸都会翻转。让九盏指示灯全部亮起。',
  },
  keypad: {
    kicker: 'PUZZLE 02 · 盘点密码',
    title: '破解密码锁',
    intro: '仓库的值班便签只留下了这道题。根据条件推算出数字密码——它不会自动纠错，但你可以清除后重输。',
  },
  pipes: {
    kicker: 'PUZZLE 03 · 水泵管路',
    title: '接通入水口与排水口',
    intro: '点击管件旋转 90°。所有管口都必须接到相邻管件对应的开口上；只要有一条水路从左上角入口通到右下角出口，水泵就会恢复。',
  },
  simon: {
    kicker: 'PUZZLE 04 · 花园灯序',
    title: '记住并复现灯序',
    intro: '四色灯会依次闪过一段序列。等它们闪完后，按完全相同的顺序按下四个彩灯按键。按错会从头重播；随时可以重看。',
  },
  pairs: {
    kicker: 'PUZZLE 05 · 游园翻牌机',
    title: '找出六对相同的图案',
    intro: '游园机的十二张卡牌都扣着。每次翻开两张：如果图案相同就留在桌上；不同则盖回。记住它们的位置，把六对全部配出来。',
  },
  sliding: {
    kicker: 'PUZZLE 07 · 生日滑块',
    title: '把数字蜡烛排回 1–8',
    intro: '蛋糕台上的九支蜡烛被派对客拧乱了：点击空格旁边的一块数字蜡烛，它会滑进空格。把数字排成第一行 1 2 3、第二行 4 5 6、第三行 7 8 □（空格在右下角），生日派对才会结束。',
  },
  ordering: {
    kicker: 'PUZZLE 08 · 档案归档',
    title: '按线索排好五份档案',
    intro: '归档台给了几条“谁必须早于谁”的线索。点选档案 A–E 组成一份顺序，再提交。五份档案每个只出现一次；错序会被退件，需要重新排列。',
  },
  mastermind: {
    kicker: 'PUZZLE 06 · 主机颜色推理',
    title: '用反馈推理四位密码',
    intro: '四位密码由五种颜色中选出，且四个位置互不重复。每次在下方排好四个颜色并提交：主机告诉你“位置正确”和“颜色正确但位置错”各有几个。用这些反馈推出密码。',
  },
  fuses: {
    kicker: 'PUZZLE 09 · 保险丝配平',
    title: '配平应急回路',
    intro: '车库应急灯的保险丝盒被拆散了。点击挑选几根保险丝，让它们的额定电流之和正好等于目标值——多一根少一根都不行。选好以后按「接通回路」。',
  },
  garden: {
    kicker: 'PUZZLE 10 · 花圃数织',
    title: '按数字补全水滴花圃',
    intro: '边缘的数字表示这一行 / 列连续浇灌的格数；例如 2·1 表示先两格连在一起，隔至少一格，再一格。点击格子浇水，让每一行和每一列都符合数字。',
  },
  cipher: {
    kicker: 'PUZZLE 11 · 登机口译码',
    title: '破译四位登机口令',
    intro: '四个符号分别代表 1–9 中四个不同的数字。根据下面的等式与大小线索推出映射，再把「登机口显示」里的符号按顺序译成数字。点数字键盘输入四位口令。',
  },
  frames: {
    kicker: 'PUZZLE 12 · 放映机校片',
    title: '找出每一卷的错帧',
    intro: '每卷胶片有六帧，其中五帧相同，只有一帧不同——可能是图案不同、角度歪斜，或少了角标。点出每卷的错帧；三卷全部选中就会启动放映。点错会倒带从第一卷重来。',
  },
  pouring: {
    kicker: 'PUZZLE 13 · 配药量杯',
    title: '量出准确的药液',
    intro: '三只量杯只有刻度容量、没有中间刻度。你可以接满、倒空，或把一只杯子倒进另一只直到倒出杯空或接收杯满。让任意一只量杯里正好剩下目标毫升数。',
  },
  powergate: {
    kicker: 'THE HUB / POWER MANAGER',
    title: '恢复前哨基地供电',
    intro: '把 POWER MANAGER 的 5 根电闸逐根扳上，全部合上后前哨基地恢复供电，M.E.G. 电脑才会解锁。',
  },
  gateexe: {
    kicker: 'THE HUB / GATE.EXE',
    title: '运行 Gate.exe',
    intro: 'M.E.G. 终端登录已通过。打开 Gate.exe，按下运行按钮覆盖前哨闸门控制；进度走完后通往下一层的闸门才会解锁。',
  },
};

const SIMON_BY_ID = Object.fromEntries(SIMON_COLORS.map((color) => [color.id, color]));
const PAIRS_BY_ID = Object.fromEntries(PAIR_SYMBOLS.map((symbol) => [symbol.id, symbol]));
const MASTERMIND_BY_ID = Object.fromEntries(MASTERMIND_COLORS.map((color) => [color.id, color]));

function make(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = text;
  return node;
}

export class PuzzleUI {
  constructor(modal) {
    this.modal = modal;
    this.body = modal.querySelector('#puzzle-body');
    this.title = modal.querySelector('#puzzle-title');
    this.kicker = modal.querySelector('#puzzle-kicker');
    this.intro = modal.querySelector('#puzzle-intro');
    this.status = modal.querySelector('#puzzle-status');
    this.submit = modal.querySelector('#puzzle-submit');
    this.closeButton = modal.querySelector('#puzzle-close');
    this.openFlag = false;
    this.solved = false;
    this.locked = false;
    this.task = null;
    this.puzzle = null;
    this.timers = [];
    this.code = '';
    this.counts = {};
    this.closeButton.addEventListener('click', () => this.close());
    this.submit.addEventListener('click', () => this._primary());
    this._keydown = (event) => this._onKeyDown(event);
    document.addEventListener('keydown', this._keydown);
  }

  isOpen() {
    return this.openFlag;
  }

  open(task, callbacks = {}) {
    if (!task?.puzzle) return;
    this.task = task;
    this.puzzle = task.puzzle;
    this.callbacks = callbacks;
    this.openFlag = true;
    this.solved = false;
    this.locked = false;
    this.code = '';
    this.timers = [];
    this.modal.classList.add('is-open');
    this.modal.dataset.type = this.puzzle.type;
    this.modal.dataset.solved = 'false';
    this.modal.setAttribute('aria-hidden', 'false');
    const meta =
      TASK_INFO[this.task?.type]?.puzzleCopy ??
      META[this.puzzle.type] ??
      { kicker: 'PUZZLE', title: '解开谜题', intro: '' };
    this.kicker.textContent = meta.kicker;
    this.title.textContent = meta.title;
    this.intro.textContent = meta.intro;
    this.submit.hidden = true;
    this.submit.textContent = '验证答案';
    this.submit.disabled = false;
    this.status.textContent = '';
    this.body.replaceChildren();
    this.body.classList.remove('is-locked');
    const renderer = this[`_render_${this.puzzle.type}`];
    if (!renderer) {
      this.status.textContent = '这枚谜题终端暂时无法识别。';
      return;
    }
    renderer.call(this);
  }

  close() {
    if (!this.openFlag) return;
    this._clearTimers();
    this.openFlag = false;
    this.modal.classList.remove('is-open');
    this.modal.setAttribute('aria-hidden', 'true');
    this.body.replaceChildren();
    const callback = this.callbacks?.onClose;
    this.callbacks = {};
    this.task = null;
    this.puzzle = null;
    callback?.();
  }

  markSolved() {
    if (!this.openFlag || this.solved) return;
    this._clearTimers();
    this.solved = true;
    this.locked = true;
    this.modal.dataset.solved = 'true';
    this.body.classList.add('is-locked');
    this.status.textContent = this.puzzle?.type === 'gateexe'
      ? 'Gate.exe 执行完成 · 闸门控制已覆盖'
      : '✓ 谜题已解开 · 出口正在通电';
    this.submit.hidden = false;
    this.submit.disabled = false;
    this.submit.textContent = '返回走廊';
    // Refresh success-dependent visuals (all lamps lit, pipe glow, etc.).
    if (typeof this._refreshSolvedVisuals === 'function') this._refreshSolvedVisuals();
  }

  reject() {
    if (!this.openFlag || this.solved) return;
    this.locked = false;
    this.body.classList.remove('is-locked');
    this.submit.disabled = false;
    this.status.textContent = '终端没有接受这个答案 · 再检查一下线索，然后再试一次';
    if (this.puzzle?.type === 'colorcopy') {
      this.colorCopy = [];
      this._updateColorCopy();
    }
  }

  _clearTimers() {
    for (const timer of this.timers) window.clearTimeout(timer);
    this.timers = [];
  }

  _after(ms, callback) {
    const timer = window.setTimeout(callback, ms);
    this.timers.push(timer);
    return timer;
  }

  _complete(answer) {
    if (this.locked || this.solved) return;
    this.locked = true;
    this.body.classList.add('is-locked');
    this.status.textContent = '正在把答案交给终端…';
    this.submit.disabled = true;
    this.callbacks?.onSubmit?.(this.task.id, answer);
  }

  _primary() {
    if (this.solved) {
      this.close();
      return;
    }
    if (this.locked || !this.puzzle) return;
    if (this.puzzle.type === 'keypad') this._submitKeypad();
    else if (this.puzzle.type === 'mastermind') this._submitMastermind();
    else if (this.puzzle.type === 'ordering') this._submitOrdering();
    else if (this.puzzle.type === 'fuses') this._submitFuses();
    else if (this.puzzle.type === 'garden') this._submitGarden();
    else if (this.puzzle.type === 'cipher') this._submitCipher();
    else if (this.puzzle.type === 'password') this._submitPassword();
  }

  _onKeyDown(event) {
    if (!this.openFlag) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (this.locked || this.solved) return;
    if (this.puzzle?.type === 'cipher') {
      if (/^[1-9]$/.test(event.key) && this.cipherCode.length < this.puzzle.digits) {
        event.preventDefault();
        this.cipherCode += event.key;
        this._drawCipher();
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        this.cipherCode = this.cipherCode.slice(0, -1);
        this._drawCipher();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        this._submitCipher();
      }
      return;
    }
    if (this.puzzle?.type === 'balance') {
      const key = String(event.key || '').toUpperCase();
      if (key === 'Q' || key === 'E') {
        event.preventDefault();
        this._pressBalance(key);
      }
      return;
    }
    if (this.puzzle?.type !== 'keypad') return;
    if (/^[0-9]$/.test(event.key) && this.code.length < this.puzzle.digits) {
      event.preventDefault();
      this.code += event.key;
      this._updateKeypadDisplay();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      this.code = this.code.slice(0, -1);
      this._updateKeypadDisplay();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      this._submitKeypad();
    }
  }

  // ---------------------------------------------------------------- lightsout
  _render_lightsout() {
    this.board = [...this.puzzle.board];
    const grid = make('div', 'lights-grid');
    for (let i = 0; i < this.board.length; i += 1) {
      const button = make('button', 'light-cell');
      button.type = 'button';
      button.dataset.cell = String(i);
      button.setAttribute('aria-label', `第 ${i + 1} 格电闸`);
      button.append(make('span', 'light-bulb'), make('span', 'light-index', String(i + 1)));
      button.addEventListener('click', () => this._clickLight(i));
      grid.append(button);
    }
    this.lightsGrid = grid;
    this.body.append(grid, make('p', 'puzzle-note', '提示：同一格按两次等于没按；从只剩一两盏暗灯的地方倒推。'));
    this._updateLights();
  }

  _clickLight(index) {
    if (this.locked || this.solved) return;
    this.board = applyLightClick(this.board, index);
    this._updateLights();
    if (this.board.every(Boolean)) {
      this.status.textContent = '九盏灯全亮；配电盘正在并网…';
      this._complete([...this.board]);
    }
  }

  _updateLights() {
    for (const cell of this.lightsGrid.children) {
      const index = Number(cell.dataset.cell);
      cell.classList.toggle('is-on', Boolean(this.board[index]));
    }
    this.status.textContent = `已合闸 ${this.board.filter(Boolean).length} / 9 · 全亮即并网`;
  }

  _refreshSolvedVisuals() {
    if (this.puzzle.type === 'lightsout') {
      this.board = this.board.map(() => 1);
      this._updateLights();
    }
  }

  // ------------------------------------------------------------------ balance
  _render_balance() {
    this.balanceIndex = 0;
    const game = make('div', 'balance-game');
    const meter = make('div', 'balance-meter');
    const beam = make('div', 'balance-beam');
    const needle = make('div', 'balance-needle');
    meter.append(beam, needle);
    const arrow = make('div', 'balance-arrow', '');
    const steps = make('div', 'balance-steps');
    for (let i = 0; i < this.puzzle.sequence.length; i += 1) steps.append(make('span', 'balance-step'));
    const keys = make('div', 'balance-keys');
    for (const [key, label] of [['Q', 'Q · 向左'], ['E', 'E · 向右']]) {
      const button = make('button', 'balance-key', label);
      button.type = 'button';
      button.dataset.key = key;
      button.addEventListener('click', () => this._pressBalance(key));
      keys.append(button);
    }
    game.append(meter, arrow, steps, keys);
    this.balanceMeter = meter;
    this.balanceArrow = arrow;
    this.balanceSteps = steps;
    this.body.append(
      game,
      make('p', 'puzzle-note', 'Q 与 E 也可以直接用键盘按。按错会失去平衡，必须从第一段重新开始。'),
    );
    this._updateBalance();
  }

  _updateBalance() {
    const expected = this.puzzle.sequence[this.balanceIndex] ?? 'Q';
    if (this.balanceMeter) this.balanceMeter.style.setProperty('--balance-tilt', expected === 'Q' ? '-13deg' : '13deg');
    if (this.balanceArrow) this.balanceArrow.textContent = expected === 'Q' ? '← 按 Q 向左' : '按 E 向右 →';
    if (this.balanceSteps) {
      [...this.balanceSteps.children].forEach((node, index) => node.classList.toggle('is-done', index < this.balanceIndex));
    }
    this.status.textContent = `平衡 ${this.balanceIndex} / ${this.puzzle.sequence.length} · 看准横梁倾斜方向`;
  }

  _pressBalance(key) {
    if (this.locked || this.solved) return;
    const expected = this.puzzle.sequence[this.balanceIndex];
    if (key !== expected) {
      this.balanceIndex = 0;
      this._updateBalance();
      this.status.textContent = '失衡了！横梁把你甩回第一段，重新来';
      return;
    }
    this.balanceIndex += 1;
    this._updateBalance();
    if (this.balanceIndex >= this.puzzle.sequence.length) {
      this.status.textContent = '最后一步校正完成，平衡梁稳定了…';
      this._complete([...this.puzzle.sequence]);
    }
  }

  // ---------------------------------------------------------------- colorcopy
  _render_colorcopy() {
    this.colorCopy = [];
    this.submit.hidden = true;
    const slots = make('div', 'colorcopy-slots');
    for (let i = 0; i < this.puzzle.sequence.length; i += 1) slots.append(make('span', 'colorcopy-slot'));
    const keys = make('div', 'colorcopy-keys');
    const labels = { red: '红', blue: '蓝', green: '绿', yellow: '黄' };
    for (const color of this.puzzle.palette) {
      const button = make('button', 'colorcopy-key', labels[color] ?? color);
      button.type = 'button';
      button.dataset.color = color;
      button.addEventListener('click', () => this._clickColorCopy(color));
      keys.append(button);
    }
    const tools = make('div', 'colorcopy-tools');
    for (const [action, label] of [['back', '← 退一格'], ['clear', '清空']]) {
      const button = make('button', 'colorcopy-tool', label);
      button.type = 'button';
      button.dataset.action = action;
      button.addEventListener('click', () => {
        if (this.locked || this.solved) return;
        if (action === 'clear') this.colorCopy = [];
        else this.colorCopy.pop();
        this._updateColorCopy();
      });
      tools.append(button);
    }
    this.colorCopySlots = slots;
    this.body.append(
      make('p', 'puzzle-note', '先到车库西侧，按自西向东的顺序看一遍四辆彩车的颜色；电梯只接受同一顺序。'),
      slots,
      keys,
      tools,
    );
    this._updateColorCopy();
  }

  _clickColorCopy(color) {
    if (this.locked || this.solved) return;
    if (this.colorCopy.length >= this.puzzle.sequence.length) return;
    this.colorCopy.push(color);
    this._updateColorCopy();
    if (this.colorCopy.length >= this.puzzle.sequence.length) {
      this.status.textContent = '正在把四格颜色交给电梯…';
      this._complete([...this.colorCopy]);
    }
  }

  _updateColorCopy() {
    if (this.colorCopySlots) {
      [...this.colorCopySlots.children].forEach((node, index) => {
        const color = this.colorCopy[index];
        node.classList.toggle('is-filled', Boolean(color));
        if (color) node.dataset.color = color;
        else delete node.dataset.color;
      });
    }
    if (!this.locked && !this.solved) {
      this.status.textContent = `电梯颜色 ${this.colorCopy?.length ?? 0} / ${this.puzzle.sequence.length}`;
    }
  }

  // ----------------------------------------------------------------- password
  _render_password() {
    this.submit.hidden = false;
    this.submit.textContent = '登录 M.E.G. 电脑';
    const input = make('input', 'password-input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = '输入小写口令';
    input.setAttribute('aria-label', 'M.E.G. 电脑口令');
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this._submitPassword();
      }
    });
    this.passwordInput = input;
    this.body.append(
      make('p', 'puzzle-note', '终端口令：itheardyou（小写，不带空格）。'),
      input,
    );
    this.status.textContent = '等待输入 M.E.G. 口令';
    window.setTimeout(() => input.focus(), 0);
  }

  _submitPassword() {
    if (this.locked || this.solved) return;
    const value = String(this.passwordInput?.value ?? '').trim().toLowerCase();
    if (!value) {
      this.status.textContent = '先输入口令';
      return;
    }
    this._complete(value);
  }

  // v1.67 — The Hub's "find the same column" terminal from the reference.
  _render_matchcolumns() {
    const wrap = make('div', 'match-columns');
    const target = make('div', 'match-target');
    target.setAttribute('aria-label', '目标图案');
    for (const symbol of this.puzzle.target) target.append(make('span', 'match-symbol', symbol));
    const options = make('div', 'match-options');
    for (let i = 0; i < this.puzzle.options.length; i += 1) {
      const button = make('button', 'match-option');
      button.type = 'button';
      button.dataset.column = String(i);
      for (const symbol of this.puzzle.options[i]) button.append(make('span', 'match-symbol', symbol));
      button.addEventListener('click', () => this._chooseMatchColumn(i, button));
      options.append(button);
    }
    wrap.append(target, options);
    this.body.append(
      wrap,
      make('p', 'puzzle-note', '上方是目标，下方四列只有一列逐行完全相同；点选那一列。'),
    );
    this.submit.hidden = true;
    this.status.textContent = '找出与目标完全相同的列';
  }

  _chooseMatchColumn(index, button) {
    if (this.locked || this.solved) return;
    if (index === this.puzzle.answer) {
      button.classList.add('is-match');
      this.status.textContent = '四行完全一致 · 终端接受校准…';
      this._complete(index);
      return;
    }
    button.classList.add('is-wrong');
    this.status.textContent = '这一列和目标不完全一样 · 再看一遍';
    setTimeout(() => button.classList.remove('is-wrong'), 500);
  }

  // v1.69 — The Hub's POWER MANAGER five-lever panel.
  _render_powergate() {
    this.powerLevers = [...this.puzzle.levers];
    const wrap = make('div', 'powergate');
    const head = make('div', 'powergate-head', 'POWER MANAGER');
    const bar = make('div', 'powergate-bar');
    this.powerBar = make('i');
    bar.append(this.powerBar);
    const levers = make('div', 'power-levers');
    this.powerButtons = [];
    for (let i = 0; i < this.powerLevers.length; i += 1) {
      const button = make('button', 'power-lever');
      button.type = 'button';
      button.dataset.lever = String(i);
      button.innerHTML = `<span class="power-handle"></span><span class="power-index">${i + 1}</span>`;
      button.addEventListener('click', () => this._togglePowerLever(i));
      this.powerButtons.push(button);
      levers.append(button);
    }
    wrap.append(head, bar, levers);
    this.body.append(
      wrap,
      make('p', 'puzzle-note', '点击 5 根电闸，把它们全部扳上；全部合上后恢复前哨基地供电。'),
    );
    this.submit.hidden = true;
    this._updatePowerGate();
  }

  _togglePowerLever(index) {
    if (this.locked || this.solved) return;
    this.powerLevers[index] = this.powerLevers[index] ? 0 : 1;
    this._updatePowerGate();
    if (this.powerLevers.every((value) => value === 1)) {
      this.status.textContent = '5 个电闸全部合上 · 前哨基地恢复供电…';
      this._complete([...this.powerLevers]);
    }
  }

  _updatePowerGate() {
    const up = this.powerLevers.reduce((sum, value) => sum + (value ? 1 : 0), 0);
    if (this.powerBar) this.powerBar.style.width = `${(up / this.powerLevers.length) * 100}%`;
    this.powerButtons?.forEach((button, index) => {
      button.classList.toggle('is-on', Boolean(this.powerLevers[index]));
      button.setAttribute('aria-pressed', this.powerLevers[index] ? 'true' : 'false');
    });
    this.status.textContent = `POWER MANAGER · 已合上 ${up} / ${this.powerLevers.length} 个电闸`;
  }

  // v1.73 — the Hub's Gate.exe screen from the Level 1 reference.
  _render_gateexe() {
    const screen = make('div', 'gateexe-screen');
    const titlebar = make('div', 'gateexe-titlebar');
    titlebar.append(
      make('span', 'gateexe-title-text', 'Gate.exe - M.E.G. Gate Override'),
      make('span', 'gateexe-title-controls', '—  □  ×'),
    );
    const window = make('div', 'gateexe-window');
    const icon = make('div', 'gateexe-icon', 'G');
    const fileTitle = make('div', 'gateexe-file-title', 'Gate.exe');
    const fileMeta = make('div', 'gateexe-file-meta', 'M.E.G. Security Override · 2 KB');
    const desc = make('p', 'gateexe-desc', '覆盖前哨基地通往下一层的闸门控制。运行后请等待进度完成。');
    const progress = make('div', 'gateexe-progress');
    const bar = make('i');
    progress.append(bar);
    const button = make('button', 'gateexe-run', '运行 Gate.exe');
    button.type = 'button';
    const label = make('div', 'gateexe-progress-label', 'READY / 尚未运行');
    button.addEventListener('click', () => this._runGateExe(button, bar, label));
    window.append(icon, fileTitle, fileMeta, desc, progress, button, label);
    screen.append(titlebar, window);
    this.body.append(screen);
    this.submit.hidden = true;
    this.status.textContent = 'Gate.exe 尚未运行 · 按下运行按钮';
  }

  _runGateExe(button, bar, label) {
    if (this.locked || this.solved) return;
    button.disabled = true;
    let progress = 0;
    bar.style.width = '0%';
    label.textContent = 'RUNNING / 正在运行 Gate.exe…';
    this.status.textContent = 'Gate.exe 正在运行 · 覆盖前哨闸门控制…';
    const tick = () => {
      if (!this.openFlag || this.solved) return;
      progress += 12.5;
      const shown = Math.min(100, progress);
      bar.style.width = `${shown}%`;
      label.textContent = shown >= 100
        ? 'OVERRIDE COMPLETE / 门禁覆盖完成'
        : `覆盖门禁 · ${Math.round(shown)}%`;
      if (shown >= 100) this._complete(true);
      else this._after(160, tick);
    };
    this._after(140, tick);
  }

  // ------------------------------------------------------------------- keypad
  _render_keypad() {
    const clue = make('div', 'keypad-riddle');
    clue.append(make('span', 'puzzle-small-label', '值班便签'), make('p', '', this.puzzle.prompt));
    this.keypadDisplay = make('div', 'keypad-display');
    this.keypadDisplay.setAttribute('aria-live', 'polite');
    const keys = make('div', 'keypad-keys');
    const layout = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清除', '0', '←'];
    for (const key of layout) {
      const button = make('button', 'keypad-key', key);
      button.type = 'button';
      if (key === '清除') button.classList.add('is-utility');
      if (key === '←') button.dataset.key = 'back';
      else if (key === '清除') button.dataset.key = 'clear';
      else button.dataset.key = key;
      button.addEventListener('click', () => {
        if (this.locked || this.solved) return;
        if (key === '清除') this.code = '';
        else if (key === '←') this.code = this.code.slice(0, -1);
        else if (this.code.length < this.puzzle.digits) this.code += key;
        this._updateKeypadDisplay();
      });
      keys.append(button);
    }
    this.body.append(clue, this.keypadDisplay, keys);
    this.submit.hidden = false;
    this.submit.textContent = '验证密码';
    this._updateKeypadDisplay();
  }

  _updateKeypadDisplay() {
    this.keypadDisplay.replaceChildren();
    for (let i = 0; i < this.puzzle.digits; i += 1) {
      const slot = make('span', 'keypad-digit', this.code[i] ?? '·');
      if (this.code[i] !== undefined) slot.classList.add('is-filled');
      this.keypadDisplay.append(slot);
    }
    this.status.textContent = `已输入 ${this.code.length} / ${this.puzzle.digits} 位数字`;
  }

  _submitKeypad() {
    if (this.code.length !== this.puzzle.digits) {
      this.status.textContent = '位数还不够 · 再读一遍条件';
      return;
    }
    if (this.code === this.puzzle.answer) {
      this.status.textContent = '密码正确 · 锁舌正在弹开…';
      this._complete(this.code);
    } else {
      this.status.textContent = '密码错误 · 已清空，请重新推算';
      this.keypadDisplay.classList.remove('is-wrong');
      void this.keypadDisplay.offsetWidth;
      this.keypadDisplay.classList.add('is-wrong');
      this.code = '';
      this._updateKeypadDisplay();
      this.status.textContent = '密码错误 · 已清空，请重新推算';
    }
  }

  // -------------------------------------------------------------------- pipes
  _render_pipes() {
    this.rotations = new Array(this.puzzle.tiles.length).fill(0);
    const grid = make('div', 'pipes-grid');
    grid.style.setProperty('--pipes-size', String(this.puzzle.size));
    this.pipeCells = [];
    for (let i = 0; i < this.puzzle.tiles.length; i += 1) {
      const button = make('button', 'pipe-cell');
      button.type = 'button';
      button.dataset.cell = String(i);
      const last = this.puzzle.tiles.length - 1;
      if (i === 0) button.classList.add('is-inlet');
      if (i === last) button.classList.add('is-outlet');
      button.title = i === 0 ? '入水口' : i === last ? '排水口' : `管件 ${i + 1}`;
      button.addEventListener('click', () => this._clickPipe(i));
      grid.append(button);
      this.pipeCells.push(button);
    }
    const legend = make('div', 'pipes-legend');
    legend.append(make('span', 'pipes-inlet-label', '▶ 入水口'), make('span', 'pipes-outlet-label', '排水口 ◆'));
    this.body.append(legend, grid);
    this.submit.hidden = true;
    this._drawPipes();
  }

  _clickPipe(index) {
    if (this.locked || this.solved) return;
    this.rotations[index] = (this.rotations[index] + 1) % 4;
    this._drawPipes();
    if (pipesConnected(this.puzzle, this.rotations)) {
      this.status.textContent = '水路已经贯通 · 水泵开始转动…';
      this._complete([...this.rotations]);
    }
  }

  _drawPipes() {
    const directions = [
      [1, 50, 50, 50, 0],
      [2, 50, 50, 100, 50],
      [4, 50, 50, 50, 100],
      [8, 50, 50, 0, 50],
    ];
    for (let i = 0; i < this.pipeCells.length; i += 1) {
      const tile = this.puzzle.tiles[i];
      const mask = rotatePipeMask(tile.base, tile.rot + this.rotations[i]);
      const lines = directions
        .filter(([bit]) => mask & bit)
        .map(([, x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`)
        .join('');
      this.pipeCells[i].innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><g>${lines}<circle cx="50" cy="50" r="13"/></g></svg>`;
      this.pipeCells[i].setAttribute('aria-label', `旋转管件 ${i + 1}`);
    }
    this.status.textContent = '点击管件旋转 90° · 接上入口与出口';
  }

  // -------------------------------------------------------------------- simon
  _render_simon() {
    this.simonStep = 0;
    this.simonReady = false;
    const grid = make('div', 'simon-grid');
    grid.dataset.ready = 'false';
    this.simonGrid = grid;
    this.simonPads = {};
    for (const color of SIMON_COLORS) {
      const button = make('button', 'simon-pad');
      button.type = 'button';
      button.dataset.pad = color.id;
      button.style.setProperty('--pad', color.color);
      button.append(make('span', 'simon-glow'), make('strong', '', color.label));
      button.disabled = true;
      button.addEventListener('click', () => this._clickSimon(color.id));
      grid.append(button);
      this.simonPads[color.id] = button;
    }
    const replay = make('button', 'puzzle-secondary', '重播灯序');
    replay.type = 'button';
    replay.dataset.action = 'replay-simon';
    replay.addEventListener('click', () => {
      if (!this.locked && !this.solved) this._playSimon();
    });
    this.body.append(grid, replay);
    this.submit.hidden = true;
    this._after(250, () => this._playSimon());
    this.status.textContent = '先看灯序…';
  }

  _playSimon() {
    if (this.locked || this.solved) return;
    this._clearTimers();
    this.simonReady = false;
    this.simonStep = 0;
    this.simonGrid.dataset.ready = 'false';
    for (const pad of Object.values(this.simonPads)) pad.disabled = true;
    const sequence = this.puzzle.sequence;
    const step = (this.puzzle.flashMs ?? 480) * 2;
    this.status.textContent = '先看灯序…';
    sequence.forEach((id, i) => {
      this._after(120 + i * step, () => {
        this.simonPads[id]?.classList.add('is-lit');
      });
      this._after(120 + i * step + (this.puzzle.flashMs ?? 480) - 70, () => {
        this.simonPads[id]?.classList.remove('is-lit');
      });
    });
    this._after(180 + sequence.length * step, () => {
      if (this.locked || this.solved) return;
      this.simonReady = true;
      this.simonGrid.dataset.ready = 'true';
      for (const pad of Object.values(this.simonPads)) pad.disabled = false;
      this.status.textContent = '轮到你了 · 按同样的顺序点亮四盏灯';
    });
  }

  _clickSimon(id) {
    if (!this.simonReady || this.locked || this.solved) return;
    const pad = this.simonPads[id];
    pad.classList.add('is-lit');
    this._after(140, () => pad.classList.remove('is-lit'));
    if (id === this.puzzle.sequence[this.simonStep]) {
      this.simonStep += 1;
      if (this.simonStep >= this.puzzle.sequence.length) {
        this.status.textContent = '灯序完全正确 · 彩灯正在逐个亮起…';
        this._complete([...this.puzzle.sequence]);
        return;
      }
      this.status.textContent = `灯序正确 ${this.simonStep} / ${this.puzzle.sequence.length}`;
    } else {
      this.simonReady = false;
      this.simonGrid.dataset.ready = 'false';
      for (const cell of Object.values(this.simonPads)) cell.disabled = true;
      this.status.textContent = '顺序不对 · 正在重播，再记一次';
      this._after(650, () => this._playSimon());
    }
  }

  // -------------------------------------------------------------------- pairs
  _render_pairs() {
    this.matched = new Set();
    this.revealed = new Set();
    this.firstCard = null;
    this.pairsBusy = false;
    const grid = make('div', 'pairs-grid');
    for (let i = 0; i < this.puzzle.cards.length; i += 1) {
      const symbol = PAIRS_BY_ID[this.puzzle.cards[i]];
      const button = make('button', 'pair-card');
      button.type = 'button';
      button.dataset.card = String(i);
      button.dataset.symbol = this.puzzle.cards[i];
      button.style.setProperty('--pair-color', symbol.color);
      button.innerHTML = `<span class="pair-back">?</span><span class="pair-face"><b>${symbol.glyph}</b><small>${symbol.label}</small></span>`;
      button.addEventListener('click', () => this._clickPair(i));
      grid.append(button);
    }
    this.pairsGrid = grid;
    this.body.append(grid);
    this.submit.hidden = true;
    this._updatePairs();
  }

  _clickPair(index) {
    if (this.locked || this.solved || this.pairsBusy) return;
    if (this.matched.has(index) || this.revealed.has(index)) return;
    this.revealed.add(index);
    if (this.firstCard === null) {
      this.firstCard = index;
      this._updatePairs();
      return;
    }
    const first = this.firstCard;
    this.firstCard = null;
    if (this.puzzle.cards[first] === this.puzzle.cards[index]) {
      this.matched.add(first);
      this.matched.add(index);
      this.revealed.delete(first);
      this.revealed.delete(index);
      this._updatePairs();
      if (this.matched.size === this.puzzle.cards.length) {
        this.status.textContent = '六对图案全部找齐 · 游园机重新亮起…';
        this._complete({ complete: true });
      }
    } else {
      this.pairsBusy = true;
      this._updatePairs();
      this._after(700, () => {
        this.revealed.delete(first);
        this.revealed.delete(index);
        this.pairsBusy = false;
        this._updatePairs();
      });
    }
  }

  _updatePairs() {
    for (const card of this.pairsGrid.children) {
      const index = Number(card.dataset.card);
      card.classList.toggle('is-revealed', this.revealed.has(index));
      card.classList.toggle('is-matched', this.matched.has(index));
      card.disabled = this.matched.has(index);
    }
    this.status.textContent = `已配对 ${this.matched.size / 2} / ${this.puzzle.cards.length / 2} 对`;
  }

  // ------------------------------------------------------------------ sliding
  _render_sliding() {
    this.slideTiles = [...this.puzzle.tiles];
    const grid = make('div', 'slide-grid');
    this.slideGrid = grid;
    for (let i = 0; i < 9; i += 1) {
      const button = make('button', 'slide-tile');
      button.type = 'button';
      button.dataset.tile = String(i);
      button.addEventListener('click', () => this._clickSlide(i));
      grid.append(button);
    }
    this.body.append(grid, make('p', 'puzzle-note', '每次只能把空格旁边的一块数字滑进空格；空格最后要留在右下角。'));
    this.submit.hidden = true;
    this._drawSliding();
  }

  _clickSlide(index) {
    if (this.locked || this.solved) return;
    const blank = this.slideTiles.indexOf(0);
    const bx = blank % 3;
    const bz = Math.floor(blank / 3);
    const x = index % 3;
    const z = Math.floor(index / 3);
    if (Math.abs(bx - x) + Math.abs(bz - z) !== 1) return;
    [this.slideTiles[blank], this.slideTiles[index]] = [this.slideTiles[index], this.slideTiles[blank]];
    this._drawSliding();
    if (this.slideTiles.every((value, i) => (i === 8 ? value === 0 : value === i + 1))) {
      this.status.textContent = '蜡烛全部回到原位 · 蛋糕上的火苗正在熄灭…';
      this._complete([...this.slideTiles]);
    } else {
      this.status.textContent = '继续滑动 · 空格最后要留在右下角';
    }
  }

  _drawSliding() {
    for (let i = 0; i < 9; i += 1) {
      const button = this.slideGrid.children[i];
      const value = this.slideTiles[i];
      const blank = value === 0;
      button.textContent = blank ? '' : String(value);
      button.classList.toggle('is-blank', blank);
      button.classList.toggle('is-correct', !blank && value === i + 1);
      button.setAttribute('aria-label', blank ? '空格' : `数字 ${value}`);
    }
    this.status.textContent = '点击空格旁边的数字蜡烛，把它滑进空格';
  }

  // ----------------------------------------------------------------- ordering
  _render_ordering() {
    this.orderGuess = [];
    this.orderDone = new Set();
    const portrait = this.puzzle.kind === 'portrait';
    const noun = portrait ? '画像' : '档案';
    this.orderClues = make('ul', 'order-clues');
    for (const clue of this.puzzle.clues) {
      this.orderClues.append(make(
        'li',
        '',
        portrait
          ? `画像 ${clue.before} 比 画像 ${clue.after} 年轻`
          : `档案 ${clue.before} 必须早于档案 ${clue.after}`,
      ));
    }
    this.orderSlots = make('div', 'order-slots');
    const items = make('div', 'order-items');
    this.orderButtons = new Map();
    for (const id of this.puzzle.items) {
      const button = make('button', 'order-item', `${noun} ${id}`);
      button.type = 'button';
      button.dataset.item = id;
      button.addEventListener('click', () => this._clickOrderItem(id));
      items.append(button);
      this.orderButtons.set(id, button);
    }
    const clear = make('button', 'puzzle-secondary', '清空重排');
    clear.type = 'button';
    clear.dataset.action = 'clear-ordering';
    clear.addEventListener('click', () => {
      if (this.locked || this.solved) return;
      this.orderGuess = [];
      this.orderDone.clear();
      this._drawOrdering();
    });
    this.body.append(
      make('span', 'puzzle-small-label', portrait ? '年龄线索' : '归档线索'),
      this.orderClues, this.orderSlots, items, clear,
    );
    this.submit.hidden = false;
    this.submit.textContent = '验证顺序';
    this._drawOrdering();
  }

  _clickOrderItem(id) {
    if (this.locked || this.solved || this.orderDone.has(id)) return;
    if (this.orderGuess.length >= this.puzzle.items.length) return;
    this.orderGuess.push(id);
    this.orderDone.add(id);
    this._drawOrdering();
  }

  _drawOrdering() {
    this.orderSlots.replaceChildren();
    for (let i = 0; i < this.puzzle.items.length; i += 1) {
      const id = this.orderGuess[i];
      const slot = make('span', 'order-slot', id ? `档案 ${id}` : '—');
      if (id) slot.classList.add('is-filled');
      this.orderSlots.append(slot);
    }
    for (const [id, button] of this.orderButtons) {
      button.disabled = this.orderDone.has(id);
      button.classList.toggle('is-used', this.orderDone.has(id));
    }
    this.status.textContent = `已排 ${this.orderGuess.length} / ${this.puzzle.items.length} 份档案`;
  }

  _submitOrdering() {
    if (this.orderGuess.length < this.puzzle.items.length) {
      this.status.textContent = '还没排完 · 把五份档案都放进顺序里';
      return;
    }
    if (this.orderGuess.every((id, i) => id === this.puzzle.secret[i])) {
      this.status.textContent = '归档顺序正确 · 柜门正在弹开…';
      this._complete([...this.orderGuess]);
    } else {
      this.orderGuess = [];
      this.orderDone.clear();
      this._drawOrdering();
      this.status.textContent = '退件：顺序不对 · 逐条检查“必须早于”的线索后再排一次';
      this.orderSlots.classList.remove('is-wrong');
      void this.orderSlots.offsetWidth;
      this.orderSlots.classList.add('is-wrong');
    }
  }

  // -------------------------------------------------------------- mastermind
  _render_mastermind() {
    this.guess = [];
    this.history = [];
    this.mmBusy = false;
    const legend = make('div', 'mm-legend');
    legend.append(
      make('span', 'mm-legend-exact', '● 位置正确'),
      make('span', 'mm-legend-misplaced', '○ 颜色对、位置错'),
    );
    this.mmHistory = make('div', 'mm-history');
    this.mmSlots = make('div', 'mm-slots');
    this.mmPalette = make('div', 'mm-palette');
    const paletteWrap = make('div', 'mm-palette-wrap');
    for (const color of MASTERMIND_COLORS) {
      const button = make('button', 'mm-color');
      button.type = 'button';
      button.dataset.color = color.id;
      button.style.setProperty('--color', color.color);
      button.setAttribute('aria-label', color.label);
      button.append(make('span'), make('small', '', color.label));
      button.addEventListener('click', () => this._pickMastermind(color.id));
      paletteWrap.append(button);
    }
    const clear = make('button', 'puzzle-secondary', '清空这一行');
    clear.type = 'button';
    clear.dataset.action = 'clear-mastermind';
    clear.addEventListener('click', () => {
      if (this.mmBusy || this.locked || this.solved) return;
      this.guess = [];
      this._drawMastermind();
    });
    this.body.append(legend, this.mmHistory, this.mmSlots, paletteWrap, clear);
    this.submit.hidden = false;
    this.submit.textContent = '提交猜测';
    this._drawMastermind();
  }

  _pickMastermind(color) {
    if (this.mmBusy || this.locked || this.solved) return;
    if (this.guess.length >= 4) return;
    this.guess.push(color);
    this._drawMastermind();
  }

  _drawMastermind() {
    this.mmSlots.replaceChildren();
    for (let i = 0; i < 4; i += 1) {
      const slot = make('span', 'mm-slot');
      const id = this.guess[i];
      if (id) {
        slot.style.setProperty('--color', MASTERMIND_BY_ID[id].color);
        slot.classList.add('is-filled');
      } else {
        slot.textContent = '?';
      }
      this.mmSlots.append(slot);
    }
    this.mmHistory.replaceChildren();
    if (!this.history.length) {
      this.mmHistory.append(make('p', 'mm-empty', '还没有猜测。每次反馈都会保留在这里，供你推理。'));
    }
    for (const [index, entry] of this.history.entries()) {
      const row = make('div', 'mm-history-row');
      row.append(make('span', 'mm-turn', String(index + 1).padStart(2, '0')));
      const dots = make('span', 'mm-guess-dots');
      for (const color of entry.guess) {
        const dot = make('i');
        dot.style.setProperty('--color', MASTERMIND_BY_ID[color].color);
        dots.append(dot);
      }
      row.append(dots);
      const score = make('span', 'mm-score');
      score.append(
        make('b', 'mm-exact', `● ${entry.score.exact}`),
        make('b', 'mm-misplaced', `○ ${entry.score.misplaced}`),
      );
      row.append(score);
      this.mmHistory.append(row);
    }
    this.mmHistory.scrollTop = this.mmHistory.scrollHeight;
    this.status.textContent = `已选 ${this.guess.length} / 4 个颜色${this.history.length ? ' · 每次提交会返回位置反馈' : ''}`;
  }

  _submitMastermind() {
    if (this.mmBusy || this.guess.length < 4) {
      this.status.textContent = '先在下方选满四个颜色，再提交猜测';
      return;
    }
    const guess = [...this.guess];
    const score = mastermindScore(this.puzzle.secret, guess);
    if (score.exact === 4) {
      this.history.push({ guess, score });
      this._drawMastermind();
      this.status.textContent = '四个位置全部正确 · 主机正在解锁…';
      this._complete(guess);
      return;
    }
    this.mmBusy = true;
    this.submit.disabled = true;
    this.history.push({ guess, score });
    this.guess = [];
    this._drawMastermind();
    this.mmBusy = false;
    this.submit.disabled = false;
    this.status.textContent = `● 位置正确 ${score.exact} 个 · ○ 颜色对但位置错 ${score.misplaced} 个`;
  }

  // ------------------------------------------------------------------- fuses
  _render_fuses() {
    this.fuseSelected = new Set();
    this.fuseButtons = [];
    this.fuseGrid = make('div', 'fuse-grid');
    for (let index = 0; index < this.puzzle.fuses.length; index += 1) {
      const amps = this.puzzle.fuses[index];
      const button = make('button', 'fuse-tile');
      button.type = 'button';
      button.dataset.fuse = String(index);
      button.setAttribute('aria-label', `${amps} 安培保险丝`);
      button.append(make('span', 'fuse-bolt', '⚡'), make('b', 'fuse-amps', String(amps)), make('span', 'fuse-unit', 'A'));
      button.addEventListener('click', () => this._toggleFuse(index));
      this.fuseGrid.append(button);
      this.fuseButtons.push(button);
    }
    this.fuseReadout = make('div', 'fuse-readout');
    this.body.append(
      make('span', 'puzzle-small-label', '应急保险丝盒'),
      this.fuseGrid,
      this.fuseReadout,
      make('p', 'puzzle-note', '点击保险丝选中或取消。选中的安培数之和必须正好等于目标，多一根少一根都接不通。'),
    );
    this.submit.hidden = false;
    this.submit.textContent = '接通应急回路';
    this._drawFuses();
  }

  _toggleFuse(index) {
    if (this.locked || this.solved) return;
    if (this.fuseSelected.has(index)) this.fuseSelected.delete(index);
    else this.fuseSelected.add(index);
    this._drawFuses();
  }

  _fuseTotal() {
    let total = 0;
    for (const index of this.fuseSelected) total += this.puzzle.fuses[index];
    return total;
  }

  _drawFuses() {
    const total = this._fuseTotal();
    for (let index = 0; index < this.fuseButtons.length; index += 1) {
      const button = this.fuseButtons[index];
      const selected = this.fuseSelected.has(index);
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    }
    const difference = this.puzzle.target - total;
    this.fuseReadout.classList.toggle('is-over', total > this.puzzle.target);
    this.fuseReadout.replaceChildren(
      make('span', '', `已选 ${this.fuseSelected.size} 根`),
      make('b', '', `${total} A`),
      make('span', '', `/ 目标 ${this.puzzle.target} A`),
    );
    this.status.textContent =
      total === this.puzzle.target
        ? '电流正好配平 · 按下「接通应急回路」'
        : difference > 0
          ? `还差 ${difference} A · 继续挑选保险丝`
          : `超出目标 ${-difference} A · 取消一根试试`;
  }

  _submitFuses() {
    const total = this._fuseTotal();
    if (!this.fuseSelected.size) {
      this.status.textContent = '还没选保险丝 · 至少先挑一根';
      return;
    }
    if (total !== this.puzzle.target) {
      this.status.textContent = `回路拒绝：当前 ${total} A，需要正好 ${this.puzzle.target} A`;
      this.fuseReadout.classList.remove('is-wrong');
      void this.fuseReadout.offsetWidth;
      this.fuseReadout.classList.add('is-wrong');
      return;
    }
    this.status.textContent = '电流配平 · 应急灯正在一盏盏亮起…';
    this._complete([...this.fuseSelected].sort((a, b) => a - b));
  }

  // ------------------------------------------------------------------ garden
  _gardenClueNode(runs, extraClass = '') {
    const node = make('div', `garden-clue ${extraClass}`.trim());
    if (!runs.length) node.append(make('span', 'garden-clue-zero', '–'));
    else for (const run of runs) node.append(make('span', '', String(run)));
    node.setAttribute('aria-label', runs.length ? runs.join('、') : '没有浇灌');
    return node;
  }

  _render_garden() {
    this.gardenCells = new Array(this.puzzle.size * this.puzzle.size).fill(0);
    this.gardenButtons = [];
    const grid = make('div', 'garden-grid');
    grid.style.setProperty('--garden-size', String(this.puzzle.size));
    grid.append(make('span', 'garden-corner', '水'));
    for (let col = 0; col < this.puzzle.size; col += 1) {
      grid.append(this._gardenClueNode(this.puzzle.colClues[col], 'is-col'));
    }
    for (let row = 0; row < this.puzzle.size; row += 1) {
      grid.append(this._gardenClueNode(this.puzzle.rowClues[row], 'is-row'));
      for (let col = 0; col < this.puzzle.size; col += 1) {
        const index = row * this.puzzle.size + col;
        const button = make('button', 'garden-cell');
        button.type = 'button';
        button.dataset.cell = String(index);
        button.setAttribute('aria-label', `第 ${row + 1} 行第 ${col + 1} 列`);
        button.addEventListener('click', () => this._toggleGarden(index));
        grid.append(button);
        this.gardenButtons.push(button);
      }
    }
    this.gardenBoard = grid;
    this.body.append(
      grid,
      make('p', 'puzzle-note', '数字 = 这一行 / 列连续浇灌的格数；2·1 表示“连续两格，隔一格，再一格”。空的横行 / 列一块也不浇。'),
    );
    this.submit.hidden = false;
    this.submit.textContent = '浇灌花圃';
    this._drawGarden();
  }

  _toggleGarden(index) {
    if (this.locked || this.solved) return;
    this.gardenCells[index] = this.gardenCells[index] ? 0 : 1;
    this._drawGarden();
  }

  _drawGarden() {
    for (let index = 0; index < this.gardenButtons.length; index += 1) {
      const button = this.gardenButtons[index];
      const watered = Boolean(this.gardenCells[index]);
      button.classList.toggle('is-watered', watered);
      button.setAttribute('aria-pressed', watered ? 'true' : 'false');
    }
    const watered = this.gardenCells.reduce((sum, value) => sum + value, 0);
    this.status.textContent = `已浇灌 ${watered} 格 · 对照四周数字，完成后提交`;
  }

  _submitGarden() {
    if (gardenSolved(this.puzzle, this.gardenCells)) {
      this.status.textContent = '每一行每一列都对上了 · 水滴正沿着藤蔓流进花圃…';
      this._complete([...this.gardenCells]);
      return;
    }
    this.status.textContent = '花圃没有通过检验 · 有一行或一列的数字还没对上';
    this.gardenBoard.classList.remove('is-wrong');
    void this.gardenBoard.offsetWidth;
    this.gardenBoard.classList.add('is-wrong');
  }

  // ------------------------------------------------------------------ cipher
  _render_cipher() {
    this.cipherCode = '';
    this.cipherGlyph = Object.fromEntries(this.puzzle.symbols.map((symbol) => [symbol.id, symbol.glyph]));
    const sequence = make('div', 'cipher-sequence');
    for (const id of this.puzzle.sequence) {
      sequence.append(make('span', 'cipher-symbol', this.cipherGlyph[id]));
    }
    const equations = make('ul', 'cipher-equations');
    for (const equation of this.puzzle.equations) equations.append(make('li', '', equation.text));
    this.cipherSlots = make('div', 'cipher-slots');
    const keypad = make('div', 'cipher-keypad');
    for (let digit = 1; digit <= 9; digit += 1) {
      const button = make('button', 'cipher-key', String(digit));
      button.type = 'button';
      button.dataset.key = String(digit);
      button.setAttribute('aria-label', `输入数字 ${digit}`);
      button.addEventListener('click', () => this._clickCipherKey(String(digit)));
      keypad.append(button);
    }
    const back = make('button', 'cipher-key is-back', '⌫');
    back.type = 'button';
    back.dataset.action = 'cipher-back';
    back.setAttribute('aria-label', '删除最后一位');
    back.addEventListener('click', () => {
      if (this.locked || this.solved) return;
      this.cipherCode = this.cipherCode.slice(0, -1);
      this._drawCipher();
    });
    keypad.append(back);
    this.body.append(
      make('span', 'puzzle-small-label', '登机口显示 · 按顺序译成数字'),
      sequence,
      make('span', 'puzzle-small-label', '译码线索'),
      equations,
      this.cipherSlots,
      keypad,
      make('p', 'puzzle-note', '四个符号分别代表四个不同的数字（1–9）。可以点数字键盘，也可以直接敲键盘上的数字与 Backspace。'),
    );
    this.submit.hidden = false;
    this.submit.textContent = '提交登机口令';
    this._drawCipher();
  }

  _clickCipherKey(digit) {
    if (this.locked || this.solved) return;
    if (this.cipherCode.length >= this.puzzle.digits) return;
    this.cipherCode += digit;
    this._drawCipher();
  }

  _drawCipher() {
    this.cipherSlots.replaceChildren();
    for (let index = 0; index < this.puzzle.digits; index += 1) {
      const slot = make('span', 'cipher-slot', this.cipherCode[index] ?? '·');
      slot.classList.toggle('is-filled', Boolean(this.cipherCode[index]));
      this.cipherSlots.append(slot);
    }
    this.status.textContent = `已输入 ${this.cipherCode.length} / ${this.puzzle.digits} 位登机口令`;
  }

  _submitCipher() {
    if (this.cipherCode.length < this.puzzle.digits) {
      this.status.textContent = `口令还不够 ${this.puzzle.digits} 位 · 先把每个符号都译出来`;
      return;
    }
    if (this.cipherCode === this.puzzle.answer) {
      this.status.textContent = '口令通过 · 登机口闸门正在打开…';
      this._complete(this.cipherCode);
      return;
    }
    this.cipherCode = '';
    this._drawCipher();
    this.status.textContent = '口令错误 · 从头再来，逐条检查符号等式';
    this.cipherSlots.classList.remove('is-wrong');
    void this.cipherSlots.offsetWidth;
    this.cipherSlots.classList.add('is-wrong');
  }

  // ------------------------------------------------------------------ frames
  _render_frames() {
    this.frameRound = 0;
    this.frameSelections = [];
    this.frameProgress = make('div', 'film-progress');
    this.frameBoard = make('div', 'film-grid');
    this.body.append(
      this.frameProgress,
      this.frameBoard,
      make('p', 'puzzle-note', '每卷一眨眼就放完了：五帧相同，只有一帧不一样。三种差异：图案 / 倾斜 / 右下角的圆点角标。'),
    );
    this.submit.hidden = true;
    this._drawFrames();
  }

  _drawFrames() {
    const round = this.puzzle.rounds[this.frameRound];
    this.frameProgress.replaceChildren();
    for (let index = 0; index < this.puzzle.rounds.length; index += 1) {
      const step = make('span', `film-progress-step${index < this.frameRound ? ' is-done' : ''}${index === this.frameRound ? ' is-active' : ''}`);
      step.append(make('b', '', String(index + 1)), make('small', '', index < this.frameRound ? '已校' : index === this.frameRound ? '放映中' : '待校'));
      this.frameProgress.append(step);
    }
    this.frameBoard.replaceChildren();
    round.frames.forEach((frame, index) => {
      const button = make('button', 'film-frame');
      button.type = 'button';
      button.dataset.frame = String(index);
      button.style.setProperty('--film-tone', frame.tone);
      button.setAttribute('aria-label', `第 ${index + 1} 帧`);
      const glyph = make('span', 'film-glyph', frame.glyph);
      if (frame.tilt) glyph.classList.add('is-tilted');
      if (frame.tilt) button.classList.add('is-tilted');
      button.append(glyph);
      if (frame.stamp) button.append(make('span', 'film-stamp', '●'));
      button.addEventListener('click', () => this._clickFrame(index));
      this.frameBoard.append(button);
    });
    this.status.textContent = `第 ${this.frameRound + 1} / ${this.puzzle.rounds.length} 卷 · 找出不相同的那一帧`;
  }

  _clickFrame(index) {
    if (this.locked || this.solved) return;
    const round = this.puzzle.rounds[this.frameRound];
    if (index !== round.odd) {
      this.frameSelections = [];
      this.frameRound = 0;
      this._drawFrames();
      this.status.textContent = '错帧！胶片倒带，从第一卷重新开始';
      this.frameBoard.classList.remove('is-wrong');
      void this.frameBoard.offsetWidth;
      this.frameBoard.classList.add('is-wrong');
      return;
    }
    this.frameSelections.push(index);
    if (this.frameRound >= this.puzzle.rounds.length - 1) {
      this.status.textContent = '三卷胶片全部校正 · 放映机开始转动…';
      this._complete([...this.frameSelections]);
      return;
    }
    this.frameRound += 1;
    this._drawFrames();
  }

  // ----------------------------------------------------------------- pouring
  _render_pouring() {
    this.pourState = new Array(this.puzzle.caps.length).fill(0);
    this.pourHistory = [];
    this.pourButtons = [];
    this.pourJugs = [];
    const labels = ['A', 'B', 'C'];
    const jugs = make('div', 'pour-jugs');
    for (let index = 0; index < this.puzzle.caps.length; index += 1) {
      const jug = make('div', 'pour-jug');
      jug.dataset.jug = String(index);
      const glass = make('div', 'pour-glass');
      const fill = make('div', 'pour-fill');
      glass.append(fill);
      const amount = make('span', 'pour-amount', `0 / ${this.puzzle.caps[index]} mL`);
      const actions = make('div', 'pour-jug-actions');
      for (const [action, text] of [['fill', '接满'], ['empty', '倒空']]) {
        const button = make('button', 'pour-action pour-jug-action', text);
        button.type = 'button';
        button.dataset.action = action;
        button.dataset.jug = String(index);
        button.addEventListener('click', () => this._pourMove(action, index));
        actions.append(button);
        this.pourButtons.push({ button, action, jug: index });
      }
      jug.append(make('span', 'pour-label', `量杯 ${labels[index]}`), glass, amount, actions);
      jugs.append(jug);
      jug._fill = fill;
      jug._amount = amount;
      this.pourJugs.push(jug);
    }
    const pours = make('div', 'pour-transfers');
    for (let from = 0; from < this.puzzle.caps.length; from += 1) {
      for (let to = 0; to < this.puzzle.caps.length; to += 1) {
        if (from === to) continue;
        const button = make('button', 'pour-action pour-transfer', `${labels[from]} → ${labels[to]}`);
        button.type = 'button';
        button.dataset.action = 'pour';
        button.dataset.from = String(from);
        button.dataset.to = String(to);
        button.setAttribute('aria-label', `把量杯 ${labels[from]} 倒入量杯 ${labels[to]}`);
        button.addEventListener('click', () => this._pourMove('pour', from, to));
        pours.append(button);
        this.pourButtons.push({ button, action: 'pour', from, to });
      }
    }
    this.body.append(
      make('div', 'pour-goal', `目标：让任意一只量杯里正好剩下 ${this.puzzle.amount} mL`),
      jugs,
      make('span', 'puzzle-small-label', '相互倾倒（倒出杯空，或接收杯满时停止）'),
      pours,
      make('p', 'puzzle-note', '没有中间刻度：只有接满、倒空、互相倾倒三种动作。点错了可以用下方按钮撤销上一步，或把三只量杯全部倒空重置。'),
    );
    const historyActions = make('div', 'pour-history-actions');
    this.pourUndoButton = make('button', 'pour-action pour-undo', '撤销上一步');
    this.pourUndoButton.type = 'button';
    this.pourUndoButton.dataset.action = 'undo';
    this.pourUndoButton.addEventListener('click', () => this._undoPour());
    this.pourResetButton = make('button', 'pour-action pour-reset', '全部倒空重置');
    this.pourResetButton.type = 'button';
    this.pourResetButton.dataset.action = 'reset';
    this.pourResetButton.addEventListener('click', () => this._resetPour());
    historyActions.append(this.pourUndoButton, this.pourResetButton);
    this.body.append(historyActions);
    this.submit.hidden = true;
    this._drawPouring();
  }

  _undoPour() {
    if (this.locked || this.solved || !this.pourHistory.length) return;
    this.pourState = this.pourHistory.pop();
    this._drawPouring();
    this.status.textContent = `已撤销 · 现在 ${this.pourState.map((value, i) => `${['A', 'B', 'C'][i]}=${value}`).join(' / ')}`;
  }

  _resetPour() {
    if (this.locked || this.solved) return;
    if (!this.pourHistory.length && this.pourState.every((value) => value === 0)) return;
    this.pourHistory = [];
    this.pourState = new Array(this.puzzle.caps.length).fill(0);
    this._drawPouring();
    this.status.textContent = '三只量杯已全部倒空并重置 · 从头开始配药';
  }

  _pourMove(type, from, to = null) {
    if (this.locked || this.solved) return;
    const move = type === 'pour' ? { type, from, to } : { type, jug: from };
    const next = pourTransition(this.puzzle.caps, this.pourState, move);
    if (!next) {
      this.status.textContent = '这一步倒不动 · 换一只量杯或先接满 / 倒空';
      return;
    }
    this.pourHistory.push([...this.pourState]);
    this.pourState = next;
    this._drawPouring();
    if (next.includes(this.puzzle.amount)) {
      this.status.textContent = `量杯里正好剩下 ${this.puzzle.amount} mL · 配药完成…`;
      this._complete([...next]);
    }
  }

  _drawPouring() {
    for (let index = 0; index < this.pourState.length; index += 1) {
      const value = this.pourState[index];
      const cap = this.puzzle.caps[index];
      const jug = this.pourJugs[index];
      if (!jug) continue;
      jug._fill.style.height = `${cap ? (value / cap) * 100 : 0}%`;
      jug._amount.textContent = `${value} / ${cap} mL`;
      jug.classList.toggle('is-target', value === this.puzzle.amount);
      jug.classList.toggle('is-empty', value === 0);
    }
    for (const entry of this.pourButtons) {
      if (entry.action === 'fill') entry.button.disabled = this.pourState[entry.jug] >= this.puzzle.caps[entry.jug];
      else if (entry.action === 'empty') entry.button.disabled = this.pourState[entry.jug] <= 0;
      else entry.button.disabled = this.pourState[entry.from] <= 0 || this.pourState[entry.to] >= this.puzzle.caps[entry.to];
    }
    if (this.pourUndoButton) this.pourUndoButton.disabled = !this.pourHistory.length;
    if (this.pourResetButton) this.pourResetButton.disabled = !this.pourHistory.length && this.pourState.every((value) => value === 0);
    this.status.textContent = `目标 ${this.puzzle.amount} mL · 当前 ${this.pourState.map((value, i) => `${['A', 'B', 'C'][i]}=${value}`).join(' / ')}`;
  }
}
