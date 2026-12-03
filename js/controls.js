/**
 * js/controls.js
 * Unified Keyboard + Multi-Touch control handler for 2D riding.
 * Separates continuous held inputs (gas, brake, wheelie) from edge-triggered
 * gear shifts and pause actions, and clears all held inputs on window blur.
 */

export class ControlsManager {
  constructor() {
    this.held = {
      gas: false,
      brake: false,
      wheelie: false,
    };
    this.justPressed = {
      gearUp: false,
      gearDown: false,
      pause: false,
    };

    this.touchPointers = new Map(); // pointerId -> controlName
    this.touchElements = {};
    this.enabled = false;

    this.onKeyDown = this.handleKeyDown.bind(this);
    this.onKeyUp = this.handleKeyUp.bind(this);
    this.onBlur = this.clearAll.bind(this);
  }

  bind() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clearAll();
    });

    const buttons = document.querySelectorAll('[data-control]');
    buttons.forEach((btn) => {
      const ctrl = btn.getAttribute('data-control');
      this.touchElements[ctrl] = btn;

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!this.enabled) return;
        this.touchPointers.set(e.pointerId, ctrl);
        btn.classList.add('active-press');
        this.applyControlDown(ctrl);
      });

      const release = (e) => {
        if (this.touchPointers.has(e.pointerId)) {
          const releasedCtrl = this.touchPointers.get(e.pointerId);
          this.touchPointers.delete(e.pointerId);
          this.releaseControlIfUnused(releasedCtrl);
        }
      };

      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    });
  }

  setEnabled(isEnabled) {
    this.enabled = isEnabled;
    if (!isEnabled) {
      this.clearAll();
    }
  }

  clearAll() {
    this.held.gas = false;
    this.held.brake = false;
    this.held.wheelie = false;
    this.justPressed.gearUp = false;
    this.justPressed.gearDown = false;
    this.justPressed.pause = false;
    this.touchPointers.clear();
    Object.values(this.touchElements).forEach((el) => el.classList.remove('active-press'));
  }

  applyControlDown(ctrl) {
    if (ctrl === 'gas' || ctrl === 'brake' || ctrl === 'wheelie') {
      this.held[ctrl] = true;
    } else if (ctrl === 'gearUp') {
      this.justPressed.gearUp = true;
    } else if (ctrl === 'gearDown') {
      this.justPressed.gearDown = true;
    }
  }

  releaseControlIfUnused(ctrl) {
    const stillActive = Array.from(this.touchPointers.values()).includes(ctrl);
    if (!stillActive) {
      if (this.touchElements[ctrl]) {
        this.touchElements[ctrl].classList.remove('active-press');
      }
      if (ctrl === 'gas' || ctrl === 'brake' || ctrl === 'wheelie') {
        this.held[ctrl] = false;
      }
    }
  }

  handleKeyDown(e) {
    if (!this.enabled) return;
    const code = e.code;

    if (code === 'Escape' && !e.repeat) {
      this.justPressed.pause = true;
      return;
    }

    if (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyD' || code === 'ArrowRight') {
      e.preventDefault();
      this.held.gas = true;
      this.setBtnHighlight('gas', true);
    } else if (code === 'KeyS' || code === 'ArrowDown' || code === 'KeyA' || code === 'ArrowLeft') {
      e.preventDefault();
      this.held.brake = true;
      this.setBtnHighlight('brake', true);
    } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
      e.preventDefault();
      this.held.wheelie = true;
      this.setBtnHighlight('wheelie', true);
    } else if ((code === 'KeyE' || code === 'BracketRight' || code === 'PageUp') && !e.repeat) {
      e.preventDefault();
      this.justPressed.gearUp = true;
      this.flashBtn('gearUp');
    } else if ((code === 'KeyQ' || code === 'BracketLeft' || code === 'PageDown') && !e.repeat) {
      e.preventDefault();
      this.justPressed.gearDown = true;
      this.flashBtn('gearDown');
    }
  }

  handleKeyUp(e) {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyD' || code === 'ArrowRight') {
      this.held.gas = false;
      this.setBtnHighlight('gas', false);
    } else if (code === 'KeyS' || code === 'ArrowDown' || code === 'KeyA' || code === 'ArrowLeft') {
      this.held.brake = false;
      this.setBtnHighlight('brake', false);
    } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
      this.held.wheelie = false;
      this.setBtnHighlight('wheelie', false);
    }
  }

  setBtnHighlight(ctrl, active) {
    const el = this.touchElements[ctrl];
    if (!el) return;
    el.classList.toggle('active-press', active);
  }

  flashBtn(ctrl) {
    const el = this.touchElements[ctrl];
    if (!el) return;
    el.classList.add('active-press');
    setTimeout(() => el.classList.remove('active-press'), 130);
  }

  consumeFrameInput() {
    const snapshot = {
      gas: this.held.gas,
      brake: this.held.brake,
      wheelie: this.held.wheelie,
      justPressed: { ...this.justPressed },
    };
    this.justPressed.gearUp = false;
    this.justPressed.gearDown = false;
    this.justPressed.pause = false;
    return snapshot;
  }
}
