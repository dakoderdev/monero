(function (root) {
  const GUARDADO_EN = 'monero.ajustes';
  const LETRAS = ['puntos', 'comun'];
  function leer(guardado) {
    let crudo;
    try {
      crudo = JSON.parse(guardado || '{}');
    } catch {
      crudo = {};
    }
    if (!crudo || typeof crudo !== 'object') crudo = {};
    return {
      letra: LETRAS.includes(crudo.letra) ? crudo.letra : 'puntos',
      menosMovimiento: typeof crudo.menosMovimiento === 'boolean' ? crudo.menosMovimiento : null,
    };
  }
  const cambiar = (ajustes, cambios) => leer(JSON.stringify({ ...ajustes, ...cambios }));
  const quiereMenosMovimiento = (ajustes, elDispositivoLoPide) =>
    ajustes.menosMovimiento ?? elDispositivoLoPide;
  const reglas = { GUARDADO_EN, LETRAS, leer, cambiar, quiereMenosMovimiento };
  if (typeof module !== 'undefined') {
    module.exports = reglas;
    return;
  }
  function leerDelNavegador() {
    try {
      return localStorage.getItem(GUARDADO_EN);
    } catch {
      return null;
    }
  }
  const dispositivo = matchMedia('(prefers-reduced-motion: reduce)'),
    calma = new EventTarget();
  let actuales = leer(leerDelNavegador());
  Object.defineProperty(calma, 'matches', {
    get: () => quiereMenosMovimiento(actuales, dispositivo.matches),
  });
  function aplicar() {
    const raiz = document.documentElement;
    raiz.classList.toggle('letra-comun', actuales.letra === 'comun');
    raiz.classList.toggle('menos-movimiento', calma.matches);
  }
  let calmaAntes = calma.matches;
  function avisar() {
    aplicar();
    if (calmaAntes === calma.matches) return;
    calmaAntes = calma.matches;
    calma.dispatchEvent(new Event('change'));
  }
  function guardarEnElNavegador(texto) {
    try {
      localStorage.setItem(GUARDADO_EN, texto);
      return true;
    } catch {
      return false;
    }
  }
  function guardar(cambios) {
    actuales = cambiar(actuales, cambios);
    guardarEnElNavegador(JSON.stringify(actuales));
    avisar();
  }
  dispositivo.addEventListener('change', avisar);
  aplicar();
  root.Ajustes = {
    ...reglas,
    calma,
    guardar,
    actuales: () => actuales,
    elDispositivoLoPide: () => dispositivo.matches,
  };
})(this);
