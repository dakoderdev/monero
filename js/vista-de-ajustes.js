const ANCHOS_POR_LETRA = {
  puntos: { '.': 0.2, ',': 0.3, cifra: 0.6 },
  comun: { '.': 0.28, ',': 0.28, cifra: 0.64 },
};
const MUESTRA_DE_IMPORTE = '$1.250';
const letraComun = () => Ajustes.actuales().letra === 'comun';
function anchoDeImporte(text) {
  const anchos = ANCHOS_POR_LETRA[Ajustes.actuales().letra];
  return [...text].reduce((n, c) => n + (anchos[c] ?? anchos.cifra), 0);
}
const importeGrande = (t, neg, columnas) =>
  letraComun() ? cifraComun(t, neg) : dots(t, neg, columnas);
function importeDePregunta(t, income) {
  const html = letraComun()
    ? cifraComun(t, !income, 'monto')
    : dots(t, !income).replace('<svg ', '<svg class="monto" ');
  return html.replace(/aria-label="\S+ /, 'aria-label="' + (income ? 'Entró ' : 'Salió '));
}
function opcionDeLetra(letra, nombre, muestra) {
  return (
    '<button type="button" data-letra="' +
    letra +
    '" aria-pressed="' +
    (Ajustes.actuales().letra === letra) +
    '"><span class="muestra" aria-hidden="true">' +
    muestra +
    '</span>' +
    nombre +
    '</button>'
  );
}
function opcionesDeLetra() {
  return (
    '<div class="letras" role="group" aria-label="Cómo se ven los números">' +
    opcionDeLetra('puntos', 'Con puntos', dots(MUESTRA_DE_IMPORTE, null, 1)) +
    opcionDeLetra('comun', 'Letra común', cifraComun(MUESTRA_DE_IMPORTE, null)) +
    '</div>'
  );
}
const PASO_DE_LETRA = {
  titulo: '¿Cómo querés ver los números?',
  texto:
    'Los importes grandes, como el total del mes, se pueden ver con puntos o con letra común, que es más fácil de leer. Lo podés cambiar cuando quieras en Ajustes.',
  cuerpo: opcionesDeLetra,
};
function renderAjustes() {
  document.querySelector('#ajustes-letras').innerHTML = opcionesDeLetra();
  document.querySelector('#menos-movimiento').checked = Ajustes.calma.matches;
  document.querySelector('#movimiento-nota').textContent =
    Ajustes.elDispositivoLoPide() && Ajustes.actuales().menosMovimiento === null
      ? 'Tu dispositivo pide menos movimiento, así que ya viene activado.'
      : 'Frena las animaciones, como la portada y el gráfico del resumen.';
}
document.addEventListener('click', (event) => {
  const letra = event.target.closest('[data-letra]')?.dataset.letra;
  if (!letra) return;
  Ajustes.guardar({ letra });
  for (const boton of document.querySelectorAll('[data-letra]'))
    boton.setAttribute('aria-pressed', boton.dataset.letra === letra);
});
document.querySelector('#menos-movimiento').addEventListener('change', (e) => {
  Ajustes.guardar({ menosMovimiento: e.target.checked });
  renderAjustes();
});
Ajustes.calma.addEventListener('change', renderAjustes);
renderAjustes();
