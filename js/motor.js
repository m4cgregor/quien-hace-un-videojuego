/* Motor de novela visual: parser + validador + ejecución + interfaz.
   Sin dependencias. El núcleo (parsear/avanzar/elegir) también corre bajo Node. */
(function (root) {
  'use strict';

  /* ================= NUCLEO: PARSER ================= */
  var ID = '[A-Za-z0-9_\\u00C0-\\u017F]+';
  var RE_ID = new RegExp('^' + ID + '$');
  var RE_PJ = /^\[personaje\s+(\S+)\s+"([^"]*)"\s+(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6})\s*\]$/;
  var RE_DIAL = new RegExp('^(' + ID + ')(?:/(' + ID + '))?\\s*:\\s?(.*)$');
  var LADOS = { izq: 1, centro: 1, der: 1 };
  var OPS = ['=', '!=', '>', '<'];
  var MODOS = ['pelicula', 'juego', 'estados'];
  var REACCIONES = ['salto', 'temblor', 'susto', 'asentir'];

  // Rutas candidatas de una imagen, en orden de prueba: primero la copia liviana (arte_web, webp),
  // después el original (arte, png). tipo: 'personaje' | 'fondo' | 'ilustracion' | 'ui' (id = nombre del archivo, ej. portada) | 'rol' (garabato de un rol: ui/roles/{id}).
  // Cada segmento va con encodeURIComponent (ids con tilde o ñ: diseño_juego -> dise%C3%B1o_juego), lo que anda igual por http y por file://. Función pura (la usa la interfaz y los tests).
  function urlsArte(tipo, id, expr) {
    var e = encodeURIComponent, base;
    if (tipo === 'personaje') base = 'personajes/' + e(id) + '_' + e(expr == null || expr === '' ? 'neutral' : expr);
    else if (tipo === 'fondo') base = 'fondos/' + e(id);
    else if (tipo === 'ilustracion') base = 'ilustraciones/' + e(id);
    else if (tipo === 'ui') base = 'ui/' + e(id);
    else if (tipo === 'rol') base = 'ui/roles/' + e(id);
    else throw new Error('Tipo de arte desconocido: ' + tipo);
    return ['arte_web/' + base + '.webp', 'arte/' + base + '.png'];
  }

  function quitarComillas(v) {
    v = v.trim();
    if (v.length >= 2 && v.charAt(0) === '"' && v.charAt(v.length - 1) === '"') return v.slice(1, -1);
    return v;
  }

  function parsear(texto) {
    var lineas = String(texto).replace(/\r\n?/g, '\n').split('\n');
    var P = { personajes: {}, pasajes: {}, orden: [], errores: [], roles: {}, clave: '', preguntas: [], equipoCmd: null };
    var clavePuesta = false;
    var cur = null, menu = null, pregunta = null;

    function err(n, t, m) { P.errores.push({ linea: n, texto: t, mensaje: m }); }
    function cerrarMenu() {
      if (pregunta) {
        err(pregunta.linea, pregunta.raw, 'Hay una línea "?" que no está seguida de opciones "*".');
        pregunta = null;
      }
      menu = null;
    }
    function agregar(item, n, s) {
      item.linea = n; item.raw = s;
      cur.items.push(item);
      cur.ultimaLinea = n; cur.ultimoTexto = s;
    }

    for (var i = 0; i < lineas.length; i++) {
      var n = i + 1, s = lineas[i].trim();
      if (!s || s.indexOf('//') === 0) continue;

      if (s.indexOf('==') === 0) {
        cerrarMenu();
        var nombre = s.slice(2).trim();
        if (!RE_ID.test(nombre)) { err(n, s, 'Nombre de etiqueta inválido. Usá letras, números y guion bajo, sin espacios.'); cur = null; continue; }
        if (P.pasajes[nombre]) { err(n, s, 'La etiqueta "' + nombre + '" ya existe (primera vez en la línea ' + P.pasajes[nombre].linea + ').'); cur = null; continue; }
        cur = { nombre: nombre, linea: n, raw: s, items: [], ultimaLinea: n, ultimoTexto: s };
        P.pasajes[nombre] = cur; P.orden.push(nombre);
        continue;
      }

      if (s.charAt(0) === '?') {
        if (!cur) { err(n, s, 'Esta línea está fuera de un pasaje (falta "== etiqueta" antes).'); continue; }
        menu = null;
        if (pregunta) err(pregunta.linea, pregunta.raw, 'Hay una línea "?" que no está seguida de opciones "*".');
        pregunta = { texto: s.slice(1).trim(), linea: n, raw: s };
        cur.ultimaLinea = n; cur.ultimoTexto = s;
        continue;
      }

      if (s.charAt(0) === '*') {
        if (!cur) { err(n, s, 'Esta línea está fuera de un pasaje (falta "== etiqueta" antes).'); continue; }
        var k = s.lastIndexOf('->');
        var ot, od;
        if (k < 0) { err(n, s, 'Falta "-> etiqueta" al final de la opción.'); ot = s.slice(1).trim(); od = ''; }
        else { ot = s.slice(1, k).trim(); od = s.slice(k + 2).trim(); }
        if (k >= 0 && (!od || /\s/.test(od))) err(n, s, 'Después de "->" tiene que ir una sola etiqueta.');
        if (k >= 0 && !ot) err(n, s, 'La opción no tiene texto.');
        if (!menu) {
          menu = { tipo: 'menu', prompt: pregunta ? pregunta.texto : null, opciones: [] };
          pregunta = null;
          agregar(menu, n, s);
        }
        menu.opciones.push({ texto: ot, destino: od, linea: n, raw: s });
        cur.ultimaLinea = n; cur.ultimoTexto = s;
        continue;
      }

      // cualquier otra línea cierra un menú abierto
      cerrarMenu();

      if (s.charAt(0) === '[') {
        var m = RE_PJ.exec(s);
        if (m) {
          if (P.personajes[m[1]]) err(n, s, 'El personaje "' + m[1] + '" ya fue declarado.');
          else if (!RE_ID.test(m[1])) err(n, s, 'Id de personaje inválido.');
          else P.personajes[m[1]] = { id: m[1], nombre: m[2], color: m[3] };
          continue;
        }
        if (/^\[personaje[\s\]]/.test(s)) { err(n, s, 'Declaración de personaje mal formada. Formato: [personaje id "Nombre visible" #hex]'); continue; }
        if (s.charAt(s.length - 1) !== ']') { err(n, s, 'Falta el "]" al final del comando.'); continue; }
        var inner = s.slice(1, -1).trim();
        var cmd = inner.split(/\s+/)[0];
        var arg = inner.slice(cmd.length).trim();
        var partes = arg ? arg.split(/\s+/) : [];
        if (cmd === 'clave') {
          var kl = quitarComillas(arg);
          if (!kl) err(n, s, '[clave] necesita un texto. Ej: [clave azotea-2027]');
          else if (clavePuesta) err(n, s, '[clave] aparece más de una vez. Tiene que haber una sola.');
          else { P.clave = kl; clavePuesta = true; }
          continue;
        }
        if (!cur) { err(n, s, 'Este comando está fuera de un pasaje (falta "== etiqueta" antes).'); continue; }
        var it = null;
        switch (cmd) {
          case 'titulo':
            if (!arg) err(n, s, 'Falta el texto del título.'); else it = { tipo: 'titulo', texto: arg };
            break;
          case 'fondo':
            if (partes.length !== 1) err(n, s, '[fondo] necesita exactamente un id. Ej: [fondo cine]'); else it = { tipo: 'fondo', id: partes[0] };
            break;
          case 'ilustracion':
            if (partes.length !== 1) err(n, s, '[ilustracion] necesita exactamente un id, o "fuera" para quitarla. Ej: [ilustracion salida]');
            else it = { tipo: 'ilustracion', id: partes[0] === 'fuera' ? null : partes[0] };
            break;
          case 'musica':
          case 'ambiente':
            if (partes.length !== 1) err(n, s, '[' + cmd + '] necesita exactamente un id, o "fuera" para cortarlo. Ej: [' + cmd + ' ' + (cmd === 'musica' ? 'cine' : 'calle') + ']');
            else if (partes[0] !== 'fuera' && !RE_ID.test(partes[0])) err(n, s, 'Id de ' + cmd + ' inválido "' + partes[0] + '". Usá letras, números y guion bajo (es el nombre del archivo mp3).');
            else it = { tipo: cmd, id: partes[0] === 'fuera' ? null : partes[0] };
            break;
          case 'entra':
            if (partes.length !== 2) err(n, s, '[entra] necesita personaje y lado. Ej: [entra vera izq]');
            else if (!LADOS[partes[1]]) err(n, s, 'Lado inválido "' + partes[1] + '". Usá izq, centro o der.');
            else it = { tipo: 'entra', id: partes[0], lado: partes[1] };
            break;
          case 'sale':
            if (partes.length !== 1) err(n, s, '[sale] necesita un personaje. Ej: [sale vera]'); else it = { tipo: 'sale', id: partes[0] };
            break;
          case 'reaccion':
            if (partes.length !== 2) err(n, s, '[reaccion] necesita personaje y tipo. Ej: [reaccion vera salto]');
            else if (REACCIONES.indexOf(partes[1]) < 0) err(n, s, 'Reacción desconocida "' + partes[1] + '". Usá ' + REACCIONES.slice(0, -1).join(', ') + ' o ' + REACCIONES[REACCIONES.length - 1] + '.');
            else it = { tipo: 'reaccion', id: partes[0], reaccion: partes[1] };
            break;
          case 'set':
            if (partes.length < 2) err(n, s, '[set] necesita nombre y valor. Ej: [set gusto sonido]');
            else it = { tipo: 'set', nombre: partes[0], valor: quitarComillas(arg.slice(partes[0].length)) };
            break;
          case 'acierto':
          case 'error':
            if (partes.length !== 1) err(n, s, '[' + cmd + '] necesita un rol. Ej: [' + cmd + ' rigging]'); else it = { tipo: cmd, rol: partes[0] };
            break;
          case 'ir':
            if (partes.length !== 1) err(n, s, '[ir] necesita una etiqueta. Ej: [ir la_cadena]'); else it = { tipo: 'ir', destino: partes[0] };
            break;
          case 'si': {
            var kk = arg.lastIndexOf('->');
            var izq = kk < 0 ? '' : arg.slice(0, kk).trim();
            var dst = kk < 0 ? '' : arg.slice(kk + 2).trim();
            var tk = izq ? izq.split(/\s+/) : [];
            if (kk >= 0 && dst && !/\s/.test(dst) && tk.length === 3 && (tk[1] === 'tiene' || tk[1] === 'no_tiene')) {
              if (tk[0] !== 'equipo') err(n, s, '"' + tk[1] + '" solo se puede usar con la lista "equipo". Ej: [si equipo tiene arte -> etiqueta]');
              else it = { tipo: 'si', lista: true, nombre: 'equipo', op: tk[1], valor: tk[2], destino: dst };
            } else if (kk < 0 || !dst || /\s/.test(dst) || tk.length < 3) err(n, s, '[si] tiene el formato [si variable operador valor -> etiqueta]. Ej: [si caidas > 0 -> se_cayo]');
            else if (OPS.indexOf(tk[1]) < 0) err(n, s, 'Operador inválido "' + tk[1] + '". Usá =, !=, > o <.');
            else {
              var vsi = quitarComillas(izq.slice(tk[0].length).trim().slice(tk[1].length));
              if ((tk[1] === '>' || tk[1] === '<') && (vsi === '' || isNaN(Number(vsi)))) err(n, s, 'Con ' + tk[1] + ' el valor tiene que ser un número.');
              else it = { tipo: 'si', nombre: tk[0], op: tk[1], valor: vsi, destino: dst };
            }
            break; }
          case 'equipo': {
            var me = /^(\S+)\s+"([^"]*)"\s+(\S[\s\S]*)$/.exec(arg);
            if (!me) err(n, s, '[equipo] tiene el formato [equipo N "Pregunta" id1 id2 ...]');
            else {
              var ne = Number(me[1]), idsE = me[3].trim().split(/\s+/);
              if (!/^\d+$/.test(me[1]) || ne < 1) err(n, s, 'En [equipo], N tiene que ser un número entero de 1 o más.');
              else if (ne > idsE.length) err(n, s, 'En [equipo], N (' + ne + ') no puede ser mayor que la cantidad de roles listados (' + idsE.length + ').');
              else if (idsE.some(function (x, i) { return idsE.indexOf(x) !== i; })) err(n, s, 'En [equipo] hay un rol repetido en la lista.');
              else it = { tipo: 'equipo', n: ne, pregunta: me[2], ids: idsE };
            }
            break; }
          case 'rol': {
            var mr = /^(\S+)\s+"([^"]*)"\s+"([^"]*)"\s+"([^"]*)"$/.exec(arg);
            if (!mr) err(n, s, '[rol] necesita un id y tres textos entre comillas. Formato: [rol id "Nombre" "Qué hace" "En cine"]');
            else {
              it = { tipo: 'rol', id: mr[1], nombre: mr[2], que: mr[3], cine: mr[4] };
              if (!P.roles[mr[1]]) P.roles[mr[1]] = { id: mr[1], nombre: mr[2], que: mr[3], cine: mr[4] };
            }
            break; }
          case 'jugar':
            if (partes.length < 2 || partes.length > 3) err(n, s, '[jugar] necesita minijuego y modo, y opcionalmente "boceto". Ej: [jugar azotea juego] o [jugar azotea juego boceto]');
            else if (partes[0] !== 'azotea') err(n, s, 'Minijuego desconocido "' + partes[0] + '". El único disponible es: azotea.');
            else if (MODOS.indexOf(partes[1]) < 0) err(n, s, 'Modo inválido "' + partes[1] + '". Usá pelicula, juego o estados.');
            else if (partes.length === 3 && partes[2] !== 'boceto') err(n, s, 'Cuarta palabra inválida "' + partes[2] + '" en [jugar]. La única opción es: boceto (dibuja el minijuego con rectángulos, sin arte final).');
            else it = { tipo: 'jugar', id: partes[0], modo: partes[1], aspecto: partes.length === 3 ? 'boceto' : 'final' };
            break;
          case 'fin':
            if (arg) err(n, s, '[fin] no lleva argumentos.'); else it = { tipo: 'fin' };
            break;
          default:
            err(n, s, 'Comando desconocido: [' + cmd + ']. Los comandos válidos son: personaje, titulo, fondo, ilustracion, musica, ambiente, entra, sale, reaccion, set, acierto, error, si, rol, equipo, jugar, ir, fin, clave.');
        }
        if (it) agregar(it, n, s); else { cur.ultimaLinea = n; cur.ultimoTexto = s; }
        continue;
      }

      if (!cur) { err(n, s, 'Esta línea está fuera de un pasaje (falta "== etiqueta" antes).'); continue; }

      if (s.charAt(0) === ':') {
        agregar({ tipo: 'narracion', texto: s.slice(1).trim() }, n, s);
        continue;
      }
      var d = RE_DIAL.exec(s);
      if (d) {
        agregar({ tipo: 'dialogo', quien: d[1], expr: d[2] || null, texto: d[3].trim() }, n, s);
        continue;
      }
      err(n, s, 'No entiendo esta línea. Tiene que ser un comando [..], un diálogo "id/expresion: texto", una narración ": texto", una pregunta "? texto" o una opción "* texto -> etiqueta".');
    }
    cerrarMenu();

    /* validación cruzada */
    if (!P.pasajes.inicio) err(0, '', 'No existe el pasaje "== inicio". El juego empieza ahí.');
    P.orden.forEach(function (nom) {
      var p = P.pasajes[nom], items = p.items;
      items.forEach(function (it, idx) {
        var ref = function (id) {
          if (!P.personajes[id]) err(it.linea, it.raw, 'El personaje "' + id + '" no fue declarado. Falta [personaje ' + id + ' "Nombre" #hex] al principio.');
        };
        if (it.tipo === 'entra' || it.tipo === 'sale' || it.tipo === 'reaccion') ref(it.id);
        if (it.tipo === 'dialogo') ref(it.quien);
        if ((it.tipo === 'ir' || it.tipo === 'si') && !P.pasajes[it.destino]) err(it.linea, it.raw, 'La etiqueta "' + it.destino + '" no existe.');
        if (it.tipo === 'si' && it.lista && !P.roles[it.valor]) err(it.linea, it.raw, 'El rol "' + it.valor + '" no está declarado con [rol ...] en el guion.');
        if (it.tipo === 'equipo') it.ids.forEach(function (rid) {
          if (!P.roles[rid]) err(it.linea, it.raw, 'El rol "' + rid + '" no está declarado con [rol ...] en el guion.');
        });
        if (it.tipo === 'menu') it.opciones.forEach(function (o) {
          if (o.destino && !/\s/.test(o.destino) && !P.pasajes[o.destino]) err(o.linea, o.raw, 'La etiqueta "' + o.destino + '" no existe.');
        });
        if ((it.tipo === 'ir' || it.tipo === 'fin' || it.tipo === 'menu') && idx < items.length - 1) {
          var sig = items[idx + 1];
          err(sig.linea, sig.raw, 'Esta línea nunca se ejecuta: viene después de ' + (it.tipo === 'menu' ? 'un menú de opciones' : '[' + it.tipo + ']') + ' en el pasaje "' + nom + '".');
        }
      });
      var ult = items[items.length - 1];
      if (!ult || (ult.tipo !== 'ir' && ult.tipo !== 'fin' && ult.tipo !== 'menu')) {
        err(p.ultimaLinea, p.ultimoTexto, 'El pasaje "' + nom + '" se queda sin líneas: tiene que terminar con [ir etiqueta], opciones "*" o [fin].');
      }
    });
    P.orden.forEach(function (nom) {
      P.pasajes[nom].items.forEach(function (it) {
        if ((it.tipo === 'acierto' || it.tipo === 'error') && P.preguntas.indexOf(it.rol) < 0) P.preguntas.push(it.rol);
        if (it.tipo === 'equipo' && !P.equipoCmd) P.equipoCmd = { n: it.n, ids: it.ids };
      });
    });
    P.errores.sort(function (a, b) { return a.linea - b.linea; });
    return P;
  }

  /* ================= NUCLEO: EJECUCION ================= */
  function nuevoEstado() {
    return { label: 'inicio', idx: 0, vars: {}, score: [], ultima: '',
      escena: { fondo: null, ilustracion: null, musica: null, ambiente: null, pj: {}, expr: {}, hablando: null }, hist: [], servilleta: [], sets: [] };
  }
  function clonar(o) { return JSON.parse(JSON.stringify(o)); }

  // Procesa comandos no bloqueantes hasta llegar a un item que espera al jugador
  // (titulo, dialogo, narracion, menu) o al fin. No avanza st.idx en los bloqueantes.
  // st.eventos: efectos de un solo uso de esta llamada (hoy, las [reaccion]). Es una propiedad NO enumerable:
  // no entra en JSON.stringify ni en clonar, así que no se guarda y no se repite al restaurar una partida.
  function avanzar(P, st) {
    Object.defineProperty(st, 'eventos', { value: [], enumerable: false, writable: true, configurable: true });
    for (var g = 0; g < 100000; g++) {
      var p = P.pasajes[st.label];
      var it = p && p.items[st.idx];
      if (!it) throw new Error('Pasaje "' + st.label + '" sin línea ' + st.idx);
      var e = st.escena;
      switch (it.tipo) {
        case 'fondo': e.fondo = it.id; e.ilustracion = null; st.idx++; break;
        case 'ilustracion': e.ilustracion = it.id; st.idx++; break;
        case 'musica': e.musica = it.id; st.idx++; break;
        case 'ambiente': e.ambiente = it.id; st.idx++; break;
        case 'entra':
          e.pj[it.id] = { lado: it.lado };
          if (!e.expr[it.id]) e.expr[it.id] = 'neutral';
          st.idx++; break;
        case 'sale': delete e.pj[it.id]; if (e.hablando === it.id) e.hablando = null; st.idx++; break;
        case 'reaccion':
          // Se descarta en silencio si el personaje no está en escena o una ilustración tapa a los personajes.
          if (e.pj[it.id] && !e.ilustracion) st.eventos.push({ id: it.id, reaccion: it.reaccion, linea: it.linea });
          st.idx++; break;
        case 'set':
          st.vars[it.nombre] = it.valor;
          if (st.sets.indexOf(it.nombre) < 0) st.sets.push(it.nombre);
          st.idx++; break;
        case 'si':
          if (it.lista ? (((st.vars.equipo || []).indexOf(it.valor) >= 0) === (it.op === 'tiene')) : comparar(st.vars[it.nombre], it.op, it.valor)) { st.label = it.destino; st.idx = 0; } else st.idx++;
          break;
        case 'rol':
          if (st.servilleta.indexOf(it.id) < 0) st.servilleta.push(it.id);
          return it;
        case 'jugar': return it;
        case 'equipo': return it;
        case 'acierto': st.score.push({ rol: it.rol, ok: true, eleccion: st.ultima }); st.idx++; break;
        case 'error': st.score.push({ rol: it.rol, ok: false, eleccion: st.ultima }); st.idx++; break;
        case 'ir': st.label = it.destino; st.idx = 0; break;
        case 'fin': return it;
        case 'dialogo':
          e.expr[it.quien] = it.expr || e.expr[it.quien] || 'neutral';
          e.hablando = it.quien;
          return it;
        case 'narracion': e.hablando = null; return it;
        case 'titulo': case 'menu': return it;
        default: throw new Error('Item desconocido ' + it.tipo);
      }
    }
    throw new Error('Bucle infinito en el guion.');
  }
  function comparar(actual, op, valor) {
    if (op === '>' || op === '<') {
      var a = Number(actual === undefined || actual === null || actual === '' ? 0 : actual);
      var b = Number(valor);
      return op === '>' ? a > b : a < b;
    }
    var sa = actual === undefined || actual === null ? '' : String(actual);
    return op === '=' ? sa === valor : sa !== valor;
  }
  // Guarda el equipo elegido (en el orden en que fueron listados los roles).
  function confirmarEquipo(P, st, it, sel) {
    var ids = it.ids.filter(function (id) { return sel.indexOf(id) >= 0; });
    st.vars.equipo = ids;
    return ids;
  }
  function nombreRol(P, id) {
    if (P.roles && P.roles[id]) return P.roles[id].nombre;
    var t = String(id).replace(/_/g, ' ');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function elegir(P, st, i) {
    var it = P.pasajes[st.label].items[st.idx];
    var op = it.opciones[i];
    st.ultima = op.texto; st.label = op.destino; st.idx = 0;
    return op;
  }

  /* ================= NUCLEO: SIMULACION DEL MINIJUEGO "azotea" =================
     Unidades de mundo; y positivo hacia arriba, 0 = nivel de las terrazas.
     Paso fijo (DT), independiente de la cantidad de cuadros por segundo. */
  var JUEGO = {
    DT: 1 / 120, VEL: 90, G: 900, VSALTO: 300, COYOTE: 0.12, BUFFER: 0.12,
    T_CAIDA: 0.7, T_REAP: 0.35, AUTO: 10, X0: 20,
    DERIVA_CAIDA: 0, // al caer no avanza: se queda dentro del hueco
    ZONA_ANTES: 38, ZONA_HASTA: 4, // zona de salto: de x1-38 a x1-4
    FALLAS_ZONA: 2, FALLAS_AUTO: 4, AUTO_ASISTIDO: 14, T_AVISO: 2,
    // Huecos de 24 con un salto de 60: se puede saltar hasta 36 unidades antes del borde (0,4 s) y cruzar.
    techos: [{ x0: 0, x1: 260 }, { x0: 284, x1: 400 }, { x0: 424, x1: 540 }, { x0: 564, x1: 700 }]
  };
  function crearJuego(modo) {
    var K = JUEGO, T = K.techos, ULT = T.length - 1;
    var J = { modo: modo, estado: modo === 'pelicula' ? 'corriendo' : 'espera', empezado: modo === 'pelicula',
      x: K.X0, y: 0, vy: 0, t: 0, tEstado: 0, techo: 0, suelo: true, enSalto: false, tAire: 0,
      buffer: 0, caidas: 0, saltos: 0, acum: 0, caidasHueco: [], ayudaT: 0, ayudas: 0 };
    for (var gi = 0; gi < T.length; gi++) J.caidasHueco.push(0);
    function saltar() { J.vy = K.VSALTO; J.suelo = false; J.enSalto = true; J.estado = 'saltando'; J.saltos++; J.buffer = 0; }
    function caer() { J.estado = 'cayendo'; J.tEstado = 0; J.caidas++; J.caidasHueco[J.techo]++; J.suelo = false; J.buffer = 0; }
    function puede() { return J.suelo || (!J.enSalto && J.tAire <= K.COYOTE); }
    // Zona de salto del hueco g (despues de la terraza g), o null si todavia no corresponde mostrarla.
    J.zona = function (g) {
      if (J.modo === 'pelicula' || g >= ULT || J.caidasHueco[g] < K.FALLAS_ZONA) return null;
      return { x0: T[g].x1 - K.ZONA_ANTES, x1: T[g].x1 - K.ZONA_HASTA, auto: J.caidasHueco[g] >= K.FALLAS_AUTO };
    };
    J.empezar = function () { if (!J.empezado) { J.empezado = true; J.estado = 'corriendo'; } };
    J.pulsar = function () {
      if (J.modo === 'pelicula' || !J.empezado) return;
      if (J.estado === 'fin' || J.estado === 'cayendo' || J.estado === 'reapareciendo') return;
      if (puede()) saltar(); else J.buffer = K.BUFFER;
    };
    J.paso = function () {
      var dt = K.DT;
      if (!J.empezado || J.estado === 'fin') return;
      J.t += dt;
      if (J.ayudaT > 0) J.ayudaT = Math.max(0, J.ayudaT - dt);
      if (J.estado === 'cayendo') {
        J.tEstado += dt; J.vy -= K.G * dt; J.y += J.vy * dt; J.x += K.VEL * K.DERIVA_CAIDA * dt;
        if (J.tEstado >= K.T_CAIDA) {
          var r = T[J.techo];
          // Reaparece lejos del borde para dar tiempo a reaccionar (casi 1 s de carrera).
          J.x = Math.max(r.x0 + 8, r.x1 - 80); J.y = 0; J.vy = 0;
          J.suelo = true; J.enSalto = false; J.tAire = 0; J.estado = 'reapareciendo'; J.tEstado = 0;
        }
        return;
      }
      if (J.estado === 'reapareciendo') {
        J.tEstado += dt;
        if (J.tEstado >= K.T_REAP) J.estado = 'corriendo';
        return;
      }
      if (J.buffer > 0) J.buffer -= dt;
      if (J.modo === 'pelicula' && J.suelo && J.techo < ULT && J.x >= T[J.techo].x1 - K.AUTO) saltar();
      if (J.modo !== 'pelicula' && J.suelo && J.techo < ULT && J.caidasHueco[J.techo] >= K.FALLAS_AUTO &&
          J.x >= T[J.techo].x1 - K.AUTO_ASISTIDO) { saltar(); J.ayudaT = K.T_AVISO; J.ayudas++; }
      J.x += K.VEL * dt;
      if (J.techo === ULT && J.x >= T[ULT].x1 - 10) { J.estado = 'fin'; J.y = 0; J.vy = 0; J.suelo = true; return; }
      if (J.suelo && J.x > T[J.techo].x1) { J.suelo = false; J.enSalto = false; J.tAire = 0; }
      if (!J.suelo) {
        J.tAire += dt;
        var yp = J.y;
        J.vy -= K.G * dt; J.y += J.vy * dt;
        if (J.vy < 0 && yp >= 0 && J.y < 0) {
          for (var i = 0; i < T.length; i++) {
            if (J.x >= T[i].x0 - 6 && J.x <= T[i].x1) {
              J.y = 0; J.vy = 0; J.suelo = true; J.enSalto = false; J.tAire = 0; J.techo = i; J.estado = 'corriendo';
              if (J.buffer > 0 && J.modo !== 'pelicula') saltar();
              break;
            }
          }
        }
        if (!J.suelo && J.estado !== 'cayendo' && J.y < -8) caer();
      }
    };
    J.avanzar = function (dtReal) {
      J.acum += dtReal;
      var n = 0;
      while (J.acum >= K.DT && n < 2000) { J.paso(); J.acum -= K.DT; n++; }
    };
    return J;
  }

  /* ================= NUCLEO: CODIGO DE VERIFICACION =================
     Funciones puras (sin DOM). También las usa verificar.html.
     Carga útil (bits): 1 bit por pregunta (acierto) + máscara del equipo (1 bit por id de [equipo])
     + 14 bits con los días desde 2026-01-01. Luego 20 bits de control (FNV-1a 32 plegado)
     calculados sobre clave | nombre normalizado | carga útil. Todo en base 32 de Crockford, de a 4 con guiones.
     Disuade ediciones casuales y errores de tipeo; quien lea este código puede falsificarlo. */
  var CK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  var BITS_DIA = 14, BITS_CTRL = 20, EPOCA = Date.UTC(2026, 0, 1);

  function normalizarNombre(n) {
    var s = String(n == null ? '' : n).trim().replace(/\s+/g, ' ').toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s;
  }
  function aBits(v, n) { var s = v.toString(2); while (s.length < n) s = '0' + s; return s; }
  function control20(clave, nombre, payload) {
    var s = String(clave || '') + '|' + normalizarNombre(nombre) + '|' + payload, h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ((h >>> 20) ^ (h & 0xFFFFF)) & 0xFFFFF;
  }
  function diasDesde(fecha) { // fecha local -> días desde 2026-01-01
    var d = fecha || new Date();
    return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCA) / 86400000);
  }
  function fechaDeDias(n) {
    var d = new Date(EPOCA + n * 86400000), p = function (x) { return (x < 10 ? '0' : '') + x; };
    return p(d.getUTCDate()) + '/' + p(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear();
  }
  function largoCodigo(P) {
    var bits = P.preguntas.length + (P.equipoCmd ? P.equipoCmd.ids.length : 0) + BITS_DIA + BITS_CTRL;
    return Math.ceil(bits / 5);
  }
  function crearCodigo(P, d) {
    var Q = P.preguntas, ids = P.equipoCmd ? P.equipoCmd.ids : [], bits = '', i;
    if (!d.respuestas || d.respuestas.length !== Q.length) throw new Error('Cantidad de respuestas inválida.');
    for (i = 0; i < Q.length; i++) bits += d.respuestas[i] ? '1' : '0';
    var eq = d.equipo || [];
    eq.forEach(function (id) { if (ids.indexOf(id) < 0) throw new Error('Rol de equipo desconocido: ' + id); });
    for (i = 0; i < ids.length; i++) bits += eq.indexOf(ids[i]) >= 0 ? '1' : '0';
    if (d.dias < 0 || d.dias >= (1 << BITS_DIA) || d.dias !== Math.floor(d.dias)) throw new Error('Fecha fuera de rango.');
    bits += aBits(d.dias, BITS_DIA);
    var todo = bits + aBits(control20(P.clave, d.nombre, bits), BITS_CTRL);
    while (todo.length % 5) todo += '0';
    var out = '';
    for (i = 0; i < todo.length; i += 5) out += CK.charAt(parseInt(todo.substr(i, 5), 2));
    return out.replace(/(.{4})(?=.)/g, '$1-');
  }
  // Limpia lo que escribe la persona: mayúsculas, sin espacios ni guiones, O -> 0, I/L -> 1.
  function limpiarCodigo(c) {
    return String(c == null ? '' : c).toUpperCase().replace(/[\s\-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  }
  // Decodifica la estructura (sin saber el nombre). Devuelve {ok, motivo} o {ok, respuestas, equipo, dias, payload, ctrl}.
  function decodificarCodigo(P, codigo) {
    var c = limpiarCodigo(codigo), i;
    var mal = c.split('').filter(function (ch) { return CK.indexOf(ch) < 0; });
    if (mal.length) return { ok: false, motivo: 'El código tiene caracteres que no existen en este formato (' + mal.filter(function (x, k) { return mal.indexOf(x) === k; }).join(' ') + '). Revisá que esté copiado completo.' };
    var esperado = largoCodigo(P);
    if (c.length !== esperado) return { ok: false, motivo: 'El código tiene ' + c.length + ' caracteres y tendría que tener ' + esperado + ' (sin contar los guiones).' };
    var todo = '';
    for (i = 0; i < c.length; i++) todo += aBits(CK.indexOf(c.charAt(i)), 5);
    var Q = P.preguntas.length, ids = P.equipoCmd ? P.equipoCmd.ids : [];
    var nPay = Q + ids.length + BITS_DIA, total = nPay + BITS_CTRL;
    if (/1/.test(todo.slice(total))) return { ok: false, motivo: 'El último carácter del código no es válido.' };
    var payload = todo.slice(0, nPay), r = { ok: true, payload: payload, ctrl: parseInt(todo.substr(nPay, BITS_CTRL), 2), respuestas: [], equipo: [] };
    for (i = 0; i < Q; i++) r.respuestas.push(payload.charAt(i) === '1');
    for (i = 0; i < ids.length; i++) if (payload.charAt(Q + i) === '1') r.equipo.push(ids[i]);
    r.dias = parseInt(payload.slice(Q + ids.length), 2);
    return r;
  }
  function verificarCodigo(P, nombre, codigo, hoyDias) {
    var d = decodificarCodigo(P, codigo);
    if (!d.ok) return { valido: false, motivo: d.motivo };
    if (control20(P.clave, nombre, d.payload) !== d.ctrl) {
      return { valido: false, motivo: 'El código no corresponde a este nombre. Revisá que el nombre esté escrito como en el comprobante, o que no falte o sobre algún carácter del código. También puede venir de otra clave (otro cuatrimestre).' };
    }
    var hoy = hoyDias == null ? diasDesde(new Date()) : hoyDias;
    if (P.equipoCmd && d.equipo.length !== P.equipoCmd.n) return { valido: false, motivo: 'El código decodifica un equipo imposible (' + d.equipo.length + ' roles en lugar de ' + P.equipoCmd.n + ').' };
    if (d.dias > hoy) return { valido: false, motivo: 'La fecha del código (' + fechaDeDias(d.dias) + ') es posterior a hoy. ¿El reloj de la computadora estaba mal?' };
    var cor = d.respuestas.filter(Boolean).length;
    return { valido: true, respuestas: d.respuestas, correctas: cor, total: d.respuestas.length, equipo: d.equipo, dias: d.dias, fecha: fechaDeDias(d.dias) };
  }
  // ¿La partida está completa? Exactamente una entrada puntuada por cada pregunta.
  function partidaCompleta(P, st) {
    var Q = P.preguntas, sc = st.score || [];
    if (!Q.length || sc.length !== Q.length) return false;
    return Q.every(function (id) { return sc.filter(function (r) { return r.rol === id; }).length === 1; });
  }
  function respuestasDe(P, st) {
    return P.preguntas.map(function (id) {
      var r = (st.score || []).filter(function (x) { return x.rol === id; })[0];
      return !!(r && r.ok);
    });
  }

  /* ================= NUCLEO: AUDIO (música y ambiente) =================
     Sin DOM: recibe el constructor de Audio y el resto por parámetro (env), así que corre bajo Node con un doble de prueba.
     Archivos: audio/musica/{id}.mp3 y audio/ambiente/{id}.mp3 (las pistas del minijuego, juego_boceto y juego_final, viven en musica/).
     Tres canales con volumen propio: musica, ambiente y juego. Todos en bucle. Un cambio de id hace fundido cruzado (FADE_MS);
     el mismo id otra vez no hace nada. Los fundidos son una rampa por tiempo (setInterval, no requestAnimationFrame,
     que se pausa en pestañas de fondo). Nada suena antes del primer gesto del usuario; si play() es rechazado por la política de
     autoplay se reintenta en el siguiente gesto; un archivo que falta o no se puede decodificar se anota como fallo y no se reintenta. */
  var AUDIO = {
    VOL_MUSICA: 0.32,    // volumen máximo de la música de escena
    VOL_AMBIENTE: 0.22,  // volumen máximo del sonido ambiente
    VOL_JUEGO: 0.34,     // volumen máximo de la pista del minijuego
    FADE_MS: 900,        // duración de un fundido completo (cruzado, entrada o salida)
    PASO_MS: 50,         // cada cuánto avanza la rampa
    FACTOR_RESUMEN: 0.5, // en el resumen y el comprobante, música y ambiente bajan a la mitad
    CLAVE_SONIDO: 'introRoles_sonido_v1' // localStorage: '1' (sí) o '0' (no); aparte del guardado de la partida
  };
  function urlAudio(canal, id) {
    return 'audio/' + (canal === 'ambiente' ? 'ambiente' : 'musica') + '/' + encodeURIComponent(id) + '.mp3';
  }
  function crearAudio(env) {
    env = env || {};
    var Ctor = env.Audio || null, store = env.storage || null;
    var setI = env.setInterval || null, clearI = env.clearInterval || null;
    var ahora = env.now || function () { return Date.now(); };
    var MAXV = { musica: AUDIO.VOL_MUSICA, ambiente: AUDIO.VOL_AMBIENTE, juego: AUDIO.VOL_JUEGO };
    var NOMBRES = ['musica', 'ambiente', 'juego'];
    var sonidoOn = true;
    try { if (store && store.getItem(AUDIO.CLAVE_SONIDO) === '0') sonidoOn = false; } catch (e) { /* sin almacenamiento */ }
    var quiere = { musica: null, ambiente: null, juego: null };
    var canales = { musica: { id: null, voz: null }, ambiente: { id: null, voz: null }, juego: { id: null, voz: null } };
    var salientes = [], fallos = {};
    var desbloqueado = false, oculto = false, resumen = false, timer = null, ultimo = 0;

    function objetivo(canal) {
      if (!sonidoOn) return 0;
      if (canal === 'juego') return MAXV.juego;
      if (quiere.juego) return 0; // el minijuego tapa la escena
      return MAXV[canal] * (resumen ? AUDIO.FACTOR_RESUMEN : 1);
    }
    function nuevaVoz(canal, id) {
      var url = urlAudio(canal, id);
      return { canal: canal, id: id, url: url, max: MAXV[canal], vol: 0, obj: 0, a: null, pendiente: false, fallo: !!fallos[url], muerta: false };
    }
    function ponerVol(v, x) {
      v.vol = x;
      if (v.a) { try { v.a.volume = Math.max(0, Math.min(1, x)); } catch (e) { /* ignorar */ } }
    }
    function pausar(v) { if (v.a && !v.a.paused) { try { v.a.pause(); } catch (e) { /* ignorar */ } } }
    function descartar(v) {
      v.muerta = true; pausar(v);
      var i = salientes.indexOf(v); if (i >= 0) salientes.splice(i, 1);
    }
    function marcarFallo(v) { v.fallo = true; fallos[v.url] = true; pausar(v); }
    function crearElemento(v) {
      if (v.a || v.fallo) return;
      if (!Ctor) { marcarFallo(v); return; }
      try {
        var a = new Ctor(v.url);
        a.loop = true; a.preload = 'auto'; a.volume = Math.max(0, Math.min(1, v.vol));
        a.addEventListener('error', function () { if (!v.muerta) marcarFallo(v); });
        v.a = a;
      } catch (e) { marcarFallo(v); }
    }
    function fallarPlay(v, err) {
      if (v.muerta) return;
      var nombre = err && err.name;
      if (nombre === 'AbortError') return;        // lo interrumpió un pause() nuestro
      if (nombre === 'NotAllowedError') { v.pendiente = true; pausar(v); return; } // autoplay: se reintenta en el próximo gesto
      marcarFallo(v);                              // archivo ausente o indecodificable: no se reintenta
    }
    function intentarPlay(v) {
      var p;
      try { p = v.a.play(); } catch (e) { fallarPlay(v, e); return; }
      if (p && typeof p.catch === 'function') p.catch(function (err) { fallarPlay(v, err); });
    }
    function debeSonar(v) {
      return desbloqueado && sonidoOn && !oculto && !v.fallo && !v.pendiente && !v.muerta && (v.obj > 0 || v.vol > 0);
    }
    function aplicar(v) {
      if (v.muerta) return;
      if (debeSonar(v)) {
        if (!v.a) crearElemento(v);
        if (v.a && v.a.paused) intentarPlay(v);
      } else pausar(v);
    }
    function todas() {
      var l = [];
      NOMBRES.forEach(function (c) { if (canales[c].voz) l.push(canales[c].voz); });
      return l.concat(salientes);
    }
    function sonando(v) { return !!(v.a && !v.a.paused); }
    function necesitaTimer() {
      return todas().some(function (v) { return !v.fallo && v.vol !== v.obj && (sonando(v) || v.obj < v.vol); });
    }
    function arrancarTimer() {
      if (timer !== null || !setI || oculto || !necesitaTimer()) return;
      ultimo = ahora();
      timer = setI(function () {
        var n = ahora(), dt = Math.min(Math.max(n - ultimo, 0), 250); ultimo = n;
        tick(dt);
      }, AUDIO.PASO_MS);
    }
    function pararTimer() { if (timer !== null && clearI) clearI(timer); timer = null; }
    // Avanza todas las rampas dt milisegundos. Pública: la usan el temporizador y los tests.
    function tick(dt) {
      if (!oculto) {
        todas().forEach(function (v) {
          if (v.muerta || v.vol === v.obj) return;
          if (v.fallo || (!sonando(v) && v.obj < v.vol)) ponerVol(v, v.obj);       // no suena: se acomoda sin rampa
          else if (!sonando(v)) return;                                               // espera a poder arrancar
          else {
            var paso = v.max * dt / AUDIO.FADE_MS;
            ponerVol(v, v.vol < v.obj ? Math.min(v.obj, v.vol + paso) : Math.max(v.obj, v.vol - paso));
          }
        });
        salientes.slice().forEach(function (v) { if (v.vol <= 0 || v.fallo) descartar(v); });
        todas().forEach(aplicar); // los que llegaron a 0 se pausan
      }
      if (!necesitaTimer()) pararTimer();
    }
    function reconciliar() {
      NOMBRES.forEach(function (c) {
        var ch = canales[c], q = quiere[c];
        if (ch.id !== q) {
          if (ch.voz) { ch.voz.obj = 0; salientes.push(ch.voz); }
          ch.id = q; ch.voz = q ? nuevaVoz(c, q) : null;
        }
        if (ch.voz) ch.voz.obj = objetivo(c);
      });
      salientes.slice().forEach(function (v) {
        v.obj = 0;
        if (!v.a || v.vol <= 0 || v.fallo) descartar(v);
      });
      todas().forEach(aplicar);
      arrancarTimer();
    }

    var M = {
      tick: tick,
      // Música y ambiente que pide la escena (null = nada). Mismo id que ya suena: no hace nada.
      fijar: function (musica, ambiente) { quiere.musica = musica || null; quiere.ambiente = ambiente || null; reconciliar(); },
      // Pista del minijuego (null al cerrarlo). Mientras haya una, música y ambiente se acallan.
      juego: function (pista) { quiere.juego = pista || null; reconciliar(); },
      mitad: function (b) { resumen = !!b; reconciliar(); },
      // Primer gesto (o cualquiera posterior): habilita el audio y reintenta lo que el navegador había rechazado.
      gesto: function () {
        desbloqueado = true;
        todas().forEach(function (v) { v.pendiente = false; });
        reconciliar();
      },
      visible: function (v) {
        oculto = !v;
        if (oculto) pararTimer();
        todas().forEach(aplicar);
        arrancarTimer();
      },
      sonido: function (on) {
        on = !!on;
        sonidoOn = on;
        try { if (store) store.setItem(AUDIO.CLAVE_SONIDO, on ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
        if (!on) { todas().forEach(function (v) { ponerVol(v, 0); v.obj = 0; }); salientes.slice().forEach(descartar); }
        reconciliar();
      },
      sonidoActivo: function () { return sonidoOn; },
      // Foto del estado para tests y depuración.
      info: function () {
        var r = { sonido: sonidoOn, desbloqueado: desbloqueado, salientes: salientes.length, timer: timer !== null };
        NOMBRES.forEach(function (c) {
          var ch = canales[c], v = ch.voz;
          r[c] = { id: ch.id, vol: v ? v.vol : 0, obj: v ? v.obj : 0, sonando: v ? sonando(v) : false, fallo: v ? v.fallo : false, pendiente: v ? v.pendiente : false };
        });
        return r;
      }
    };
    return M;
  }

  var Motor = { normalizarNombre: normalizarNombre, crearCodigo: crearCodigo, decodificarCodigo: decodificarCodigo,
    verificarCodigo: verificarCodigo, partidaCompleta: partidaCompleta, respuestasDe: respuestasDe, diasDesde: diasDesde,
    fechaDeDias: fechaDeDias, limpiarCodigo: limpiarCodigo, parsear: parsear, nuevoEstado: nuevoEstado, avanzar: avanzar, elegir: elegir, clonar: clonar,
    comparar: comparar, confirmarEquipo: confirmarEquipo, nombreRol: nombreRol, crearJuego: crearJuego, JUEGO: JUEGO,
    urlsArte: urlsArte, REACCIONES: REACCIONES, AUDIO: AUDIO, urlAudio: urlAudio, crearAudio: crearAudio, ROLES_CON_ARTE: true };
  root.Motor = Motor;
  if (typeof module !== 'undefined' && module.exports) module.exports = Motor;

  /* ================= INTERFAZ (solo navegador) ================= */
  if (typeof document === 'undefined') return;

  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function cap(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function $(id) { return document.getElementById(id); }
  function colorTexto(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111' : '#fff';
  }

  function iniciarUI() {
    if (!document.getElementById('frame')) return; // página sin el juego (verificar.html)
    var TEXTO = String(window.GUION || '');
    var P = parsear(TEXTO);
    var CLAVE = 'introRoles_v1_' + hash(TEXTO);
    var reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (P.errores.length) { mostrarErrores(P.errores); return; }
    var REV = null;
    try { REV = new URLSearchParams(window.location.search).get('ir'); } catch (e) { REV = null; }
    if (REV && !P.pasajes[REV]) {
      mostrarErrores([{ linea: 0, texto: '?ir=' + REV, mensaje: 'El parámetro ?ir pide la etiqueta "' + REV + '", pero no existe en el guion.' }]);
      return;
    }
    function estadoInicial() { var e0 = nuevoEstado(); if (REV) e0.label = REV; return e0; }

    /* ---- audio (la lógica vive en el núcleo: crearAudio) ---- */
    var almacen = null;
    try { almacen = window.localStorage; } catch (e) { almacen = null; }
    var audio = crearAudio({
      Audio: window.Audio, storage: almacen,
      setInterval: function (f, ms) { return window.setInterval(f, ms); }, clearInterval: function (t) { window.clearInterval(t); }
    });
    // El navegador solo deja sonar tras un gesto: cualquiera de estos (incluidos los botones Empezar y Continuar) habilita el audio.
    ['pointerup', 'click', 'keydown', 'touchend'].forEach(function (ev) { document.addEventListener(ev, audio.gesto, true); });
    document.addEventListener('visibilitychange', function () { audio.visible(!document.hidden); });
    audio.visible(!document.hidden);

    var st = nuevoEstado();
    var modo = 'inicio'; // inicio | titulo | linea | menu | espera | resumen
    var item = null;
    var elFrame = $('frame'), elStage = $('stage'), elFondo = $('fondo'), elIlu = $('ilustracion'), elPj = $('personajes'),
      elEsc = $('esc'), elCaja = $('caja'), elNombre = $('nombre'), elTexto = $('texto'),
      elMenu = $('menu'), elPreg = $('pregunta'), elOps = $('opciones'), elSr = $('sr');

    // La tilde del arte (marca_check.png) reemplaza a la dibujada por CSS solo si cargo; si no, queda la de siempre.
    (function () {
      var im = new Image();
      im.onload = function () { document.documentElement.classList.add('arte-check'); };
      im.src = 'arte/ui/marca_check.png';
    })();

    /* ---- pistas de scroll ----
       Las barras nativas del celular son superpuestas y desaparecen: una lista larga parecia terminar donde se cortaba. Cada contenedor que scrollea
       recibe .mas-abajo / .mas-arriba mientras quede contenido para ese lado (el CSS lo usa para desvanecer el borde y mostrar una sombra). */
    var vigilados = [];
    function marcarScroll(c) {
      var max = c.scrollHeight - c.clientHeight, t = c.scrollTop;
      c.classList.toggle('mas-abajo', max > 2 && t < max - 2);
      c.classList.toggle('mas-arriba', max > 2 && t > 2);
    }
    function revisarScrolls() { vigilados.forEach(marcarScroll); }
    ['servilleta-lista', 'equipo-lista', 'inicio', 'resumen', 'comprobante', 'historial', 'servilleta', 'errores', 'confirmar'].forEach(function (id) {
      var c = $(id); if (!c) return;
      vigilados.push(c);
      c.addEventListener('scroll', function () { marcarScroll(c); }, { passive: true });
    });

    /* ---- papel de la servilleta (C11): solo si cargo, el CSS lo usa; si no, queda el dibujo por CSS ---- */
    function ponerPapel(id, variable, clase) {
      resolverImg('ui', id, null, function (url) {
        if (!url) return;
        var abs = url;
        try { abs = new URL(url, document.baseURI).href; } catch (e) { /* navegador sin URL(): queda la ruta relativa */ }
        document.documentElement.style.setProperty(variable, 'url("' + abs + '")');
        document.documentElement.classList.add(clase);
        revisarScrolls();
      });
    }

    /* ---- guardado ---- */
    function guardar() {
      if (REV) return; // modo revision: no se guarda
      try { localStorage.setItem(CLAVE, JSON.stringify(st)); } catch (e) { /* sin almacenamiento */ }
    }
    function cargarGuardado() {
      if (REV) return null;
      try {
        var raw = localStorage.getItem(CLAVE);
        if (!raw) return null;
        var s = JSON.parse(raw);
        var p = P.pasajes[s.label];
        if (!p || typeof s.idx !== 'number' || s.idx >= p.items.length || !s.escena || !s.vars || !s.score) return null;
        s.hist = s.hist || [];
        s.servilleta = s.servilleta || [];
        s.sets = s.sets || [];
        s.escena.musica = s.escena.musica || null;
        s.escena.ambiente = s.escena.ambiente || null;
        return s;
      } catch (e) { return null; }
    }
    function borrarGuardado() { if (REV) return; try { localStorage.removeItem(CLAVE); } catch (e) { } }

    /* ---- arte ---- */
    // cache[url]: lista de callbacks (cargando), true (cargó y quedó decodificada) o false (no existe).
    var cache = {}, retenidas = {};
    function cargarImg(url, cb) {
      var c = cache[url];
      if (c === true || c === false) { cb(c); return; }
      if (c) { c.push(cb); return; }
      cache[url] = [cb];
      var im = new Image();
      function fin(ok) {
        var l = cache[url]; cache[url] = ok;
        if (ok) retenidas[url] = im; // se retiene la imagen para que el navegador no descarte la decodificación
        l.forEach(function (f) { f(ok); });
      }
      im.onload = function () {
        if (im.decode) im.decode().then(function () { fin(true); }, function () { fin(true); });
        else fin(true);
      };
      im.onerror = function () { fin(false); };
      im.src = url;
    }
    // Prueba arte_web/*.webp y después arte/*.png; recuerda cuál anduvo (o que ninguna) para no reintentar.
    var resuelto = {}, pendiente = {};
    function resolverImg(tipo, id, expr, cb) {
      var k = tipo + '|' + id + '|' + (expr || '');
      if (resuelto.hasOwnProperty(k)) { cb(resuelto[k]); return; }
      if (pendiente[k]) { pendiente[k].push(cb); return; }
      pendiente[k] = [cb];
      var cand = urlsArte(tipo, id, expr), i = 0;
      function fin(u) {
        resuelto[k] = u;
        var l = pendiente[k]; delete pendiente[k];
        l.forEach(function (f) { f(u); });
      }
      (function probar() {
        if (i >= cand.length) { fin(null); return; }
        var u = cand[i++];
        cargarImg(u, function (ok) { if (ok) fin(u); else probar(); });
      })();
    }
    // Precarga lo que van a pedir las próximas líneas del pasaje (y el arranque de los destinos de un menú o [ir]).
    function precargar(label, idx, limite, prof) {
      var p = P.pasajes[label];
      if (!p) return;
      var ex = {}, i, it, nada = function () { };
      if (prof === 0) Object.keys(st.escena.expr).forEach(function (k) { ex[k] = st.escena.expr[k]; });
      for (i = idx; i < p.items.length && i < idx + limite; i++) {
        it = p.items[i];
        if (it.tipo === 'fondo') resolverImg('fondo', it.id, null, nada);
        else if (it.tipo === 'ilustracion') { if (it.id) resolverImg('ilustracion', it.id, null, nada); }
        else if (it.tipo === 'rol') { if (it.id && Motor.ROLES_CON_ARTE) resolverImg('rol', it.id, null, nada); }
        else if (it.tipo === 'entra') { if (!ex[it.id]) ex[it.id] = 'neutral'; resolverImg('personaje', it.id, ex[it.id], nada); }
        else if (it.tipo === 'dialogo') { ex[it.quien] = it.expr || ex[it.quien] || 'neutral'; resolverImg('personaje', it.quien, ex[it.quien], nada); }
        else if (it.tipo === 'ir') { if (prof < 2) precargar(it.destino, 0, 12, prof + 1); return; }
        else if (it.tipo === 'menu') {
          if (prof < 2) it.opciones.forEach(function (o) { if (o.destino) precargar(o.destino, 0, 8, prof + 1); });
          return;
        } else if (it.tipo === 'fin') return;
      }
    }

    function svgPersonaje(id, expr, color) {
      var cara;
      var K = 'stroke="#111" stroke-width="2" fill="none" stroke-linecap="round" vector-effect="non-scaling-stroke"';
      if (expr === 'feliz') {
        cara = '<path d="M72 92 Q80 82 88 92" ' + K + '/><path d="M112 92 Q120 82 128 92" ' + K + '/>' +
          '<path d="M80 112 Q100 134 120 112 Z" fill="#fff" stroke="#111" stroke-width="2" vector-effect="non-scaling-stroke"/>';
      } else if (expr === 'duda') {
        cara = '<circle cx="80" cy="98" r="4" fill="#111"/><circle cx="120" cy="98" r="4" fill="#111"/>' +
          '<path d="M70 82 L90 86" ' + K + '/><path d="M110 78 L130 70" ' + K + '/>' +
          '<path d="M82 120 Q92 112 100 120 T118 118" ' + K + '/>';
      } else {
        cara = '<circle cx="80" cy="96" r="4" fill="#111"/><circle cx="120" cy="96" r="4" fill="#111"/>' +
          '<path d="M84 118 L116 118" ' + K + '/>';
      }
      var O = 'stroke="#111" stroke-width="2" vector-effect="non-scaling-stroke"';
      return '<svg viewBox="0 0 200 400" preserveAspectRatio="xMidYMax meet" role="img" aria-label="' + esc(id + ' ' + expr) + '" xmlns="http://www.w3.org/2000/svg">' +
        '<path d="M26 400 L38 205 Q100 160 162 205 L174 400 Z" fill="' + color + '" ' + O + '/>' +
        '<path d="M86 160 L86 190 Q100 200 114 190 L114 160 Z" fill="#fff" ' + O + '/>' +
        '<circle cx="100" cy="100" r="50" fill="#fff" ' + O + '/>' +
        '<path d="M50 98 Q52 40 100 44 Q148 40 150 98 Q130 70 100 70 Q70 70 50 98 Z" fill="' + color + '" ' + O + '/>' +
        cara +
        '<rect x="30" y="208" width="140" height="26" fill="#fff" ' + O + '/>' +
        '<text x="100" y="226" text-anchor="middle" font-family="Consolas,Menlo,monospace" font-size="13" fill="#111">' + esc(id + ' · ' + expr) + '</text>' +
        '</svg>';
    }
    function svgFondo(id) {
      var M = 'stroke="#111" stroke-width="3" fill="none"';
      return '<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid meet" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">' +
        '<rect width="1600" height="900" fill="#F3EEE3"/>' +
        '<path d="M50 110 L50 50 L110 50" ' + M + '/><path d="M1490 50 L1550 50 L1550 110" ' + M + '/>' +
        '<path d="M50 790 L50 850 L110 850" ' + M + '/><path d="M1490 850 L1550 850 L1550 790" ' + M + '/>' +
        '<line x1="50" y1="740" x2="1550" y2="740" stroke="#111" stroke-width="3" stroke-dasharray="22 14"/>' +
        '<text x="800" y="440" text-anchor="middle" font-family="Consolas,Menlo,monospace" font-size="40" fill="#111">fondo: ' + esc(id) + '</text>' +
        '</svg>';
    }

    /* ---- escena ---- */
    var fondoActual = null, iluActual = null;
    var pjEls = {};
    function pintarIlustracion(id) {
      id = id || null;
      if (id === iluActual) return;
      iluActual = id;
      elIlu.innerHTML = ''; elIlu.hidden = true; elIlu.classList.remove('visible'); elPj.hidden = false;
      if (!id) return;
      resolverImg('ilustracion', id, null, function (url) {
        if (iluActual !== id || !url) return; // si no carga, se ignora: los personajes siguen visibles
        elIlu.innerHTML = '<img alt="" src="' + url + '">';
        elIlu.hidden = false; elPj.hidden = true;
        if (!reducido) { void elIlu.offsetWidth; elIlu.classList.add('visible'); } else elIlu.classList.add('visible');
      });
    }

    /* Cada personaje son 4 capas anidadas, para que las transformaciones no se pisen:
       .pj (posición + entrada/salida) > .pj-resp (respiración) > .pj-acc (salto de turno y reacciones) > .pj-fig (imágenes). */
    function crearPj(id) {
      var pj = el('div', 'pj'), resp = el('div', 'pj-resp'), acc = el('div', 'pj-acc'), fig = el('div', 'pj-fig');
      acc.appendChild(fig); resp.appendChild(acc); pj.appendChild(resp);
      var h = parseInt(hash(id), 36) || 0; // fase y duración de la respiración distintas por personaje
      pj.style.setProperty('--fase', '-' + ((h % 45) / 10) + 's');
      pj.style.setProperty('--dur-resp', (4.2 + (h % 7) / 10) + 's');
      pj._acc = acc; pj._fig = fig; pj._anim = null;
      pj.addEventListener('animationend', function (ev) {
        if (ev.target === pj && ev.animationName === 'pj-entra') pj.classList.remove('entra');
      });
      return pj;
    }
    function quitarPj(id, rapido) {
      var pj = pjEls[id];
      delete pjEls[id];
      if (!pj) return;
      if (rapido || reducido) { pj.remove(); return; }
      pj.classList.remove('entra'); pj.classList.add('sale');
      setTimeout(function () { pj.remove(); }, 320);
    }
    // Pone la imagen nueva (ya decodificada) encima y recién después saca la vieja: sin parpadeo.
    function ponerFigura(fig, nodo, fundir) {
      var viejos = Array.prototype.slice.call(fig.children);
      var anim = fundir && viejos.length && !reducido;
      nodo.classList.add('pj-capa');
      if (anim) nodo.classList.add('nuevo');
      fig.appendChild(nodo);
      function sacar() { viejos.forEach(function (v) { if (v.parentNode === fig) fig.removeChild(v); }); }
      if (anim) { void nodo.offsetWidth; nodo.classList.remove('nuevo'); setTimeout(sacar, 190); } else sacar();
    }
    function pintarEscena(quieto) {
      var e = st.escena;
      pintarIlustracion(e.ilustracion);
      if (e.fondo !== fondoActual) {
        fondoActual = e.fondo;
        if (!e.fondo) elFondo.innerHTML = '';
        else {
          var idf = e.fondo; // el fondo anterior queda hasta que el nuevo esté listo
          resolverImg('fondo', idf, null, function (url) {
            if (fondoActual !== idf) return;
            elFondo.innerHTML = url ? '<img alt="" src="' + url + '">' : svgFondo(idf);
          });
        }
      }
      Object.keys(pjEls).forEach(function (id) {
        if (!e.pj[id]) quitarPj(id, quieto);
      });
      Object.keys(e.pj).forEach(function (id) {
        var info = e.pj[id], expr = e.expr[id] || 'neutral', pj = pjEls[id];
        if (!pj) {
          pj = crearPj(id);
          if (!reducido && !quieto) pj.classList.add('entra');
          pjEls[id] = pj; elPj.appendChild(pj);
        }
        pj.setAttribute('data-lado', info.lado);
        // Atenuado: todos menos quien habla. En narración (hablando = null) nadie se atenúa.
        pj.classList.toggle('atenuado', !!e.hablando && e.hablando !== id);
        pj.classList.toggle('activo', e.hablando === id);
        if (pj.getAttribute('data-expr') !== expr) {
          var primera = !pj.hasAttribute('data-expr');
          pj.setAttribute('data-expr', expr);
          resolverImg('personaje', id, expr, function (url) {
            if (pj.getAttribute('data-expr') !== expr || !pj.parentNode) return;
            var nodo;
            if (url) { nodo = new Image(); nodo.alt = P.personajes[id].nombre; nodo.draggable = false; nodo.src = url; }
            else { nodo = el('div'); nodo.innerHTML = svgPersonaje(id, expr, P.personajes[id].color); }
            ponerFigura(pj._fig, nodo, !primera && !quieto);
          });
        }
      });
      var num = P.orden.indexOf(st.label) + 1;
      elEsc.textContent = 'esc ' + (num < 10 ? '0' : '') + num + ' · ' + st.label;
    }

    /* ---- movimiento por código (solo transform, nunca mueve el layout; nada de esto corre con movimiento reducido) ---- */
    var MOV = {
      cue: { dur: 220, kf: function () { return [{ transform: 'translateY(0)' }, { transform: 'translateY(-.8%)', offset: .4 }, { transform: 'translateY(.2%)', offset: .75 }, { transform: 'translateY(0)' }]; } },
      salto: { dur: 520, kf: function () { return [{ transform: 'translateY(0)' }, { transform: 'translateY(-2.6%)', offset: .4 }, { transform: 'translateY(0)', offset: .75 }, { transform: 'translateY(-.7%)', offset: .88 }, { transform: 'translateY(0)' }]; } },
      temblor: { dur: 400, kf: function () { return [0, -1, 1, -1, 1, -.5, 0].map(function (x) { return { transform: 'translateX(' + x + '%)' }; }); } },
      susto: { dur: 520, kf: function (dir) { return [{ transform: 'none' }, { transform: 'translateY(-.8%) rotate(' + (2.6 * dir) + 'deg)', offset: .25 }, { transform: 'translateY(-.8%) rotate(' + (2.6 * dir) + 'deg)', offset: .5 }, { transform: 'none' }]; } },
      asentir: { dur: 460, kf: function () { return [{ transform: 'translateY(0)' }, { transform: 'translateY(1.1%)', offset: .25 }, { transform: 'translateY(0)', offset: .5 }, { transform: 'translateY(.7%)', offset: .75 }, { transform: 'translateY(0)' }]; } }
    };
    function moverPj(id, tipo) {
      var pj = pjEls[id], m = MOV[tipo];
      if (!pj || !m || reducido || elPj.hidden || !pj._acc.animate) return false;
      var lado = pj.getAttribute('data-lado'), dir = lado === 'izq' ? -1 : 1; // el susto se echa hacia atrás: lejos del centro
      if (pj._anim) pj._anim.cancel();
      pj._anim = pj._acc.animate(m.kf(dir), { duration: m.dur, easing: 'ease-out' });
      return true;
    }
    // Reacciones del paso ([reaccion], que no esperan al jugador) y el saltito de quien empieza a hablar.
    function animarPaso() {
      var reac = {};
      (st.eventos || []).forEach(function (ev) { reac[ev.id] = true; moverPj(ev.id, ev.reaccion); });
      if (item && item.tipo === 'dialogo' && !reac[item.quien]) {
        var q = pjEls[item.quien];
        if (q && !q.classList.contains('entra')) moverPj(item.quien, 'cue');
      }
    }

    /* ---- maquina de escribir ---- */
    var tw = { timer: null, full: '', pos: 0, done: true };
    function terminarTexto() {
      clearTimeout(tw.timer);
      elTexto.textContent = tw.full;
      tw.done = true;
      elCaja.classList.add('lista');
    }
    function escribir(texto) {
      clearTimeout(tw.timer);
      tw.full = texto; tw.pos = 0; tw.done = false;
      elCaja.classList.remove('lista');
      elTexto.textContent = '';
      elSr.textContent = texto;
      if (reducido) { terminarTexto(); return; }
      (function tick() {
        tw.pos++;
        elTexto.textContent = tw.full.slice(0, tw.pos);
        if (tw.pos >= tw.full.length) { terminarTexto(); return; }
        var c = tw.full.charAt(tw.pos - 1);
        tw.timer = setTimeout(tick, /[.,;:?!]/.test(c) ? 130 : 20);
      })();
    }

    /* ---- historial ---- */
    function pushHist(h) { st.hist.push(h); if (st.hist.length > 400) st.hist.shift(); }

    /* ---- flujo ---- */
    function paso(sinHist) {
      detenerJuego();
      item = avanzar(P, st);
      audio.fijar(st.escena.musica, st.escena.ambiente);
      pintarEscena(!!sinHist);
      precargar(st.label, st.idx, 30, 0);
      if (!sinHist) animarPaso();
      $('titulo').hidden = true; $('carta').hidden = true; $('equipo').hidden = true;
      elMenu.hidden = true; elCaja.hidden = true;
      if (item.tipo === 'titulo') {
        modo = 'titulo';
        $('titulo-texto').textContent = item.texto;
        $('titulo').hidden = false;
        if (!sinHist) pushHist({ t: 'titulo', texto: item.texto });
      } else if (item.tipo === 'dialogo' || item.tipo === 'narracion') {
        modo = 'linea';
        var d = item.tipo === 'dialogo';
        elCaja.hidden = false;
        elCaja.classList.toggle('narr', !d);
        elNombre.hidden = !d;
        if (d) {
          var pj = P.personajes[item.quien];
          elNombre.textContent = pj.nombre;
          elNombre.style.background = pj.color;
          elNombre.style.color = colorTexto(pj.color);
          if (!sinHist) pushHist({ t: 'dialogo', quien: pj.nombre, color: pj.color, texto: item.texto });
        } else if (!sinHist) pushHist({ t: 'narracion', texto: item.texto });
        escribir(item.texto);
      } else if (item.tipo === 'menu') {
        modo = 'menu';
        elMenu.hidden = false;
        elPreg.textContent = item.prompt || '';
        elPreg.hidden = !item.prompt;
        elOps.innerHTML = '';
        item.opciones.forEach(function (o, i) {
          var b = el('button', 'op');
          b.type = 'button';
          b.appendChild(el('span', 'num', String(i + 1)));
          b.appendChild(el('span', 'optxt', o.texto));
          b.addEventListener('click', function () { elegirOpcion(i); });
          elOps.appendChild(b);
        });
        elSr.textContent = (item.prompt || 'Elegí una opción') + '. ' + item.opciones.map(function (o, i) { return (i + 1) + ': ' + o.texto; }).join('. ');
        if (!sinHist && item.prompt) pushHist({ t: 'pregunta', texto: item.prompt });
      } else if (item.tipo === 'rol') {
        modo = 'carta';
        insigniaRol($('carta-ins'), item.id, item.nombre, $('carta').firstElementChild);
        $('carta-nombre').textContent = item.nombre;
        $('carta-que').textContent = item.que;
        $('carta-cine').textContent = item.cine;
        $('carta').hidden = false;
        if (!sinHist) pushHist({ t: 'rol', texto: 'Rol anotado en la servilleta: ' + item.nombre });
      } else if (item.tipo === 'equipo') {
        iniciarEquipo(item);
      } else if (item.tipo === 'jugar') {
        iniciarJuego(item);
      } else if (item.tipo === 'fin') {
        modo = 'resumen';
        mostrarResumen();
      }
      actualizarServilleta();
      guardar();
    }
    function siguiente() {
      if (modo === 'titulo' || modo === 'carta') { st.idx++; paso(); }
      else if (modo === 'linea') {
        if (!tw.done) { terminarTexto(); return; }
        st.idx++; paso();
      }
    }
    function elegirOpcion(i) {
      if (modo !== 'menu' || !item.opciones[i]) return;
      modo = 'espera';
      pushHist({ t: 'eleccion', texto: item.opciones[i].texto });
      elegir(P, st, i);
      paso();
    }

    /* ---- resumen ---- */
    /* ---- comprobante ---- */
    var certDatos = null;
    function validarNombre(v) {
      var t = String(v || '').trim().replace(/\s+/g, ' ');
      if (t.length < 3) return { ok: false, msg: 'Escribí tu nombre y apellido (al menos 3 caracteres).' };
      if (t.length > 60) return { ok: false, msg: 'El nombre es demasiado largo (máximo 60 caracteres).' };
      return { ok: true, valor: t };
    }
    function prepararComprobante() {
      var bloque = $('comprobante-bloque'), rev = $('comprobante-revision');
      var completa = !REV && partidaCompleta(P, st);
      bloque.hidden = !completa;
      rev.hidden = completa;
      $('comp-error').textContent = '';
      if (completa) $('comp-nombre').value = st.nombre || '';
    }
    function generarComprobante() {
      var v = validarNombre($('comp-nombre').value);
      if (!v.ok) { $('comp-error').textContent = v.msg; $('comp-nombre').setAttribute('aria-invalid', 'true'); $('comp-nombre').focus(); return; }
      $('comp-error').textContent = ''; $('comp-nombre').removeAttribute('aria-invalid');
      st.nombre = v.valor; guardar();
      var resp = respuestasDe(P, st), eq = (st.vars.equipo || []).filter(function (id) { return P.equipoCmd && P.equipoCmd.ids.indexOf(id) >= 0; });
      var dias = diasDesde(new Date());
      certDatos = {
        nombre: v.valor, fecha: fechaDeDias(dias), total: P.preguntas.length,
        correctas: resp.filter(Boolean).length,
        filas: P.preguntas.map(function (id, i) { return { rol: nombreRol(P, id), ok: resp[i] }; }),
        equipo: eq.map(function (id) { return nombreRol(P, id); }),
        camino: st.vars.camino ? String(st.vars.camino) : '',
        codigo: crearCodigo(P, { nombre: v.valor, respuestas: resp, equipo: eq, dias: dias })
      };
      pintarComprobante(certDatos);
      $('comp-copiado').textContent = '';
      abrir('comprobante');
    }
    function pintarComprobante(d) {
      var c = $('cert'); c.innerHTML = '';
      c.appendChild(el('p', 'cert-etq', 'Comprobante de actividad'));
      c.appendChild(el('h2', 'cert-titulo', '¿Quién hace un videojuego?'));
      var dl = el('dl', 'cert-datos');
      [['Nombre y apellido', d.nombre], ['Fecha', d.fecha]].forEach(function (p) {
        dl.appendChild(el('dt', null, p[0])); dl.appendChild(el('dd', null, p[1]));
      });
      c.appendChild(dl);
      c.appendChild(el('p', 'cuenta', 'Respuestas correctas: ' + d.correctas + ' de ' + d.total));
      d.filas.forEach(function (f) {
        var fila = el('div', 'fila ' + (f.ok ? 'ok' : 'mal'));
        fila.appendChild(el('strong', 'rol', f.rol));
        fila.appendChild(el('span', 'veredicto', f.ok ? 'Correcto' : 'A repasar'));
        c.appendChild(fila);
      });
      if (d.equipo.length) c.appendChild(el('p', 'cert-linea', 'Tu equipo: ' + d.equipo.join(', ')));
      if (d.camino) c.appendChild(el('p', 'cert-linea', 'Lo que más disfrutás: ' + d.camino));
      c.appendChild(el('p', 'cert-etq', 'Código de verificación'));
      c.appendChild(el('p', 'cert-codigo', d.codigo));
      c.appendChild(el('p', 'cert-pie', 'Este comprobante se generó en tu navegador. No se envió ningún dato.'));
    }
    function envolver(c, texto, ancho) {
      var pal = String(texto).split(' '), lineas = [], act = '';
      pal.forEach(function (w) {
        var prueba = act ? act + ' ' + w : w;
        if (act && c.measureText(prueba).width > ancho) { lineas.push(act); act = w; } else act = prueba;
      });
      if (act) lineas.push(act);
      return lineas;
    }
    // Marco del comprobante descargable: solo trazos y rellenos nativos (nada de drawImage con PNG locales,
    // que en file:// marca el canvas como contaminado y toDataURL/toBlob fallan). Queda dentro del margen de 100 px.
    function dibujarMarco(c) {
      c.save();
      c.strokeStyle = '#272324';
      c.lineWidth = 6;
      c.strokeRect(53, 53, 1134, 1648);
      c.strokeStyle = '#494348';
      c.lineWidth = 2;
      c.strokeRect(67, 67, 1106, 1620);
      [60, 1180].forEach(function (x) {
        [60, 1694].forEach(function (y) {
          [[21, '#29252b'], [12, '#fff'], [7, '#29252b']].forEach(function (rc) {
            var r = rc[0];
            c.fillStyle = rc[1];
            c.beginPath();
            c.moveTo(x - r, y); c.lineTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r);
            c.closePath(); c.fill();
          });
        });
      });
      c.restore();
    }
    function dibujarComprobante(d) {
      var W = 1240, H = 1754, M = 100, AN = W - 2 * M, SANS = '"Segoe UI", system-ui, Roboto, Arial, sans-serif', MONO = 'Consolas, Menlo, "Courier New", monospace';
      var lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H;
      var c = lienzo.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
      dibujarMarco(c); // marco por codigo: sin drawImage, para que el canvas no se contamine en file://
      c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = '#111';
      var y = 150;
      function texto(t, fuente, alto, x) { c.font = fuente; envolver(c, t, AN - (x ? x - M : 0)).forEach(function (l) { c.fillText(l, x || M, y); y += alto; }); }
      texto('Comprobante de actividad', '30px ' + MONO, 40);
      y += 24; texto('¿Quién hace un videojuego?', 'bold 68px ' + SANS, 80);
      y += 4; c.fillRect(M, y, AN, 5); y += 56;
      texto('Nombre y apellido', '26px ' + MONO, 38);
      texto(d.nombre, 'bold 52px ' + SANS, 62);
      y += 14; texto('Fecha: ' + d.fecha, '32px ' + MONO, 44);
      y += 24; texto('Respuestas correctas: ' + d.correctas + ' de ' + d.total, 'bold 44px ' + SANS, 56);
      y += 10;
      d.filas.forEach(function (f) {
        c.font = '34px ' + SANS; c.fillStyle = '#111'; c.textAlign = 'left';
        c.fillText(f.rol, M + 16, y + 38);
        var et = f.ok ? 'Correcto' : 'A repasar';
        c.font = 'bold 28px ' + MONO;
        var bw = c.measureText(et).width + 36, bx = W - M - bw;
        c.fillStyle = f.ok ? '#1D9E75' : '#D85A30'; c.fillRect(bx, y + 4, bw, 46);
        c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(bx, y + 4, bw, 46);
        c.fillStyle = '#fff'; c.fillText(et, bx + 18, y + 38);
        c.strokeStyle = '#111'; c.lineWidth = 2; c.strokeRect(M, y, AN, 54);
        y += 54;
      });
      c.fillStyle = '#111'; y += 44;
      if (d.equipo.length) { texto('Tu equipo: ' + d.equipo.join(', '), '32px ' + SANS, 44); y += 8; }
      if (d.camino) { texto('Lo que más disfrutás: ' + d.camino, '32px ' + SANS, 44); y += 8; }
      y += 30; texto('Código de verificación', '26px ' + MONO, 38);
      var tam = 96; c.font = 'bold ' + tam + 'px ' + MONO;
      while (c.measureText(d.codigo).width > AN - 60 && tam > 30) { tam -= 4; c.font = 'bold ' + tam + 'px ' + MONO; }
      c.lineWidth = 5; c.strokeStyle = '#111'; c.strokeRect(M, y, AN, 150);
      c.textAlign = 'center'; c.fillText(d.codigo, W / 2, y + 100); c.textAlign = 'left';
      y += 150 + 60;
      c.fillStyle = '#111'; texto('Este comprobante se generó en tu navegador. No se envió ningún dato.', '28px ' + SANS, 38);
      return lienzo;
    }
    function nombreArchivo(nombre) {
      var s = normalizarNombre(nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      return 'comprobante-' + (s || 'alumno') + '.png';
    }
    function descargarImagen() {
      if (!certDatos) return;
      var lienzo = dibujarComprobante(certDatos), arch = nombreArchivo(certDatos.nombre);
      function bajar(url, liberar) {
        var a = document.createElement('a'); a.href = url; a.download = arch; a.style.display = 'none';
        document.body.appendChild(a); a.click();
        setTimeout(function () { a.remove(); if (liberar) URL.revokeObjectURL(url); }, 1000);
      }
      if (lienzo.toBlob) lienzo.toBlob(function (b) { if (b) bajar(URL.createObjectURL(b), true); else bajar(lienzo.toDataURL('image/png'), false); }, 'image/png');
      else bajar(lienzo.toDataURL('image/png'), false);
    }
    function copiarCodigo() {
      if (!certDatos) return;
      var cod = certDatos.codigo, aviso = $('comp-copiado');
      function ok() { aviso.textContent = 'Código copiado'; }
      function alterno() {
        var t = document.createElement('textarea');
        t.value = cod; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.top = '0'; t.style.opacity = '0';
        document.body.appendChild(t); t.select();
        var bien = false;
        try { bien = document.execCommand('copy'); } catch (e) { bien = false; }
        t.remove();
        if (bien) ok(); else aviso.textContent = 'No se pudo copiar. Seleccioná el código y copialo a mano.';
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cod).then(ok, alterno);
      else alterno();
    }

    function mostrarResumen() {
      prepararComprobante();
      var cont = $('resumen-lista'); cont.innerHTML = '';
      var oks = 0;
      st.score.forEach(function (r) {
        if (r.ok) oks++;
        var fila = el('div', 'fila ' + (r.ok ? 'ok' : 'mal'));
        fila.appendChild(el('strong', 'rol', nombreRol(P, r.rol)));
        fila.appendChild(el('span', 'veredicto', r.ok ? 'Correcto' : 'A repasar'));
        fila.appendChild(el('p', 'eleccion', 'Elegiste: ' + r.eleccion));
        cont.appendChild(fila);
      });
      if (!st.score.length) cont.appendChild(el('p', 'vacio', 'Todavía no hay respuestas puntuadas.'));
      $('resumen-cuenta').textContent = st.score.length
        ? 'Respuestas correctas: ' + oks + ' de ' + st.score.length
        : '';
      var beq = $('resumen-equipo'), eq = (st.vars.equipo || []).filter(function (id) { return P.roles[id]; });
      beq.innerHTML = ''; beq.hidden = !eq.length;
      if (eq.length) {
        beq.appendChild(el('h3', null, 'Tu equipo'));
        var ule = el('ul');
        eq.forEach(function (id) { ule.appendChild(el('li', null, P.roles[id].nombre)); });
        beq.appendChild(ule);
      }
      var vars = st.sets.filter(function (k) { return st.vars.hasOwnProperty(k); }), bv = $('resumen-vars');
      bv.innerHTML = '';
      bv.hidden = !vars.length;
      if (vars.length) {
        bv.appendChild(el('h3', null, 'Tus elecciones'));
        var ul = el('ul');
        vars.forEach(function (k) { ul.appendChild(el('li', null, cap(k) + ': ' + st.vars[k])); });
        bv.appendChild(ul);
      }
      abrir('resumen');
    }

    /* ---- capas modales ---- */
    var capaAbierta = null, foco = null;
    function abrir(id) {
      cerrarCapas();
      audio.mitad(id === 'resumen' || id === 'comprobante'); // en el resumen y el comprobante la música baja a la mitad
      foco = document.activeElement;
      capaAbierta = id;
      var c = $(id); c.hidden = false;
      revisarScrolls();
      var b = c.querySelector('button');
      // En el resumen no se enfoca "Volver a jugar": quien viene apretando Espacio lo borraría sin leerlo.
      if (id === 'resumen' || id === 'servilleta' || id === 'comprobante') { c.setAttribute('tabindex', '-1'); c.focus({ preventScroll: true }); }
      else if (b) b.focus();
    }
    function cerrarCapas() {
      ['inicio', 'resumen', 'historial', 'confirmar', 'servilleta', 'comprobante'].forEach(function (i) { $(i).hidden = true; });
      capaAbierta = null;
      audio.mitad(false);
    }
    function cerrarModalLigero() { // historial / confirmar
      $(capaAbierta).hidden = true; capaAbierta = null;
      // No se devuelve el foco al botón de la barra: con el foco ahí, Espacio reabría el panel en vez de avanzar.
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    }

    function pantallaInicio() {
      modo = 'inicio';
      detenerJuego();
      $('carta').hidden = true; $('equipo').hidden = true;
      $('btn-servilleta').hidden = true;
      $('titulo').hidden = true;
      elMenu.hidden = true; elCaja.hidden = true;
      audio.fijar(null, null); // la pantalla de inicio no tiene sonido
      var guardado = cargarGuardado();
      $('btn-continuar').hidden = !guardado;
      $('btn-empezar').textContent = guardado ? 'Empezar de nuevo' : 'Empezar';
      abrir('inicio');
      return guardado;
    }
    function empezar(estado, resumir) {
      st = estado;
      // reset visual
      Object.keys(pjEls).forEach(function (id) { pjEls[id].remove(); delete pjEls[id]; });
      elPj.innerHTML = '';
      fondoActual = null; elFondo.innerHTML = '';
      iluActual = null; elIlu.innerHTML = ''; elIlu.hidden = true; elPj.hidden = false;
      cerrarCapas();
      actualizarServilleta();
      paso(!!resumir);
    }

    function abrirHistorial() {
      var c = $('historial-lista'); c.innerHTML = '';
      st.hist.forEach(function (h) {
        var f = el('div', 'h-' + h.t);
        if (h.t === 'dialogo') {
          var n = el('strong', 'h-nombre', h.quien); n.style.borderBottomColor = h.color;
          f.appendChild(n); f.appendChild(el('span', null, ' ' + h.texto));
        } else if (h.t === 'eleccion') f.appendChild(el('span', null, 'Elegiste: ' + h.texto));
        else f.appendChild(el('span', null, h.texto));
        c.appendChild(f);
      });
      if (!st.hist.length) c.appendChild(el('p', null, 'Todavía no hay nada en el historial.'));
      abrir('historial');
      c.scrollTop = c.scrollHeight;
    }

    /* ---- servilleta ---- */
    function actualizarServilleta() { $('btn-servilleta').hidden = !st.servilleta.length; }
    /* Insignia de cada rol: monograma en un circulo de tinta, con color deterministico segun el id (acentos de los personajes + tinta).
       Con Motor.ROLES_CON_ARTE = true (hoy) se busca el garabato del rol (arte_web/ui/roles/{id}.webp, si no arte/ui/roles/{id}.png, via urlsArte)
       y al cargar reemplaza al monograma (clase .con-arte); si no existe o falla queda el monograma. Con la bandera en false no se pide ningun archivo. */
    var ACENTOS_ROL = ['#D85A30', '#1D9E75', '#534AB7', '#211B23'], PAPEL_RGB = [243, 238, 227];
    function acentoRol(id) {
      var h = 7; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
      return ACENTOS_ROL[h % ACENTOS_ROL.length];
    }
    function tinteRol(hex) { // 28 % de acento sobre papel: el monograma en tinta queda con contraste alto
      var c = [1, 3, 5].map(function (k, j) { return Math.round(parseInt(hex.substr(k, 2), 16) * 0.28 + PAPEL_RGB[j] * 0.72); });
      return 'rgb(' + c.join(',') + ')';
    }
    function monograma(nombre) {
      var ch = Array.from(nombre.trim()), pal = nombre.trim().split(/\s+/).filter(function (w, i) { return i === 0 || w.length > 3; });
      if (pal.length >= 2) return (Array.from(pal[0])[0] + Array.from(pal[1])[0]).toUpperCase();
      return (ch[0] || '?').toUpperCase() + (ch[1] || '').toLowerCase();
    }
    function insigniaRol(ins, id, nombre, dueno) {
      var a = acentoRol(id);
      [ins, dueno].forEach(function (x) { if (x) { x.style.setProperty('--acento', a); x.style.setProperty('--tinte', tinteRol(a)); } });
      ins.textContent = '';
      ins.classList.remove('con-arte');
      ins.setAttribute('data-rol', id); // la carta reutiliza el mismo span para cada rol: si la respuesta llega tarde, no pisa a otro rol
      ins.appendChild(el('span', 'rol-mono', monograma(nombre)));
      if (Motor.ROLES_CON_ARTE) {
        resolverImg('rol', id, null, function (url) {
          if (!url || ins.getAttribute('data-rol') !== id) return;
          var im = new Image(); im.alt = '';
          im.onload = function () { if (im.naturalWidth > 0 && ins.getAttribute('data-rol') === id) ins.classList.add('con-arte'); };
          im.onerror = function () { if (im.parentNode) im.parentNode.removeChild(im); };
          im.src = url;
          ins.appendChild(im);
        });
      }
    }
    function abrirServilleta() {
      var c = $('servilleta-lista'); c.innerHTML = '';
      var total = Object.keys(P.roles).length, n = 0;
      st.servilleta.forEach(function (id) {
        var r = P.roles[id]; if (!r) return;
        n++;
        var f = el('article', 'rol-nota');
        f.appendChild(el('span', 'rol-num', String(n)));
        var cu = el('div', 'rol-cuerpo'), ca = el('div', 'rol-cabeza'), ins = el('span', 'rol-ins');
        ins.setAttribute('aria-hidden', 'true'); insigniaRol(ins, id, r.nombre, f);
        ca.appendChild(ins); ca.appendChild(el('h3', null, r.nombre));
        cu.appendChild(ca);
        cu.appendChild(el('p', 'rol-que', r.que));
        var cine = el('p', 'rol-cine'); cine.appendChild(el('span', 'rol-tag', 'En cine')); cine.appendChild(document.createTextNode(' ' + r.cine));
        cu.appendChild(cine);
        f.appendChild(cu);
        c.appendChild(f);
      });
      if (!n) c.appendChild(el('p', 'serv-vacia', 'Todavía no anotaste ningún rol.'));
      $('servilleta-cuenta').textContent = n + ' de ' + total + (total === 1 ? ' rol' : ' roles');
      abrir('servilleta');
      c.scrollTop = 0; revisarScrolls();
    }

    /* ---- seleccion de equipo ---- */
    var selEq = {};
    function iniciarEquipo(it) {
      modo = 'equipo';
      elCaja.hidden = true; elMenu.hidden = true;
      selEq = {};
      $('equipo-pregunta').textContent = it.pregunta;
      var lista = $('equipo-lista'); lista.innerHTML = '';
      it.ids.forEach(function (id, i) {
        var r = P.roles[id];
        var b = el('button', 'carta-rol'); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.setAttribute('data-id', id);
        var h = el('h3'); h.appendChild(el('span', 'n', String(i + 1))); h.appendChild(document.createTextNode(r.nombre));
        b.appendChild(h); b.appendChild(el('p', null, r.que)); b.appendChild(el('span', 'marca'));
        b.addEventListener('click', function () { alternarEquipo(i); });
        lista.appendChild(b);
      });
      lista.scrollTop = 0;
      $('equipo').hidden = false;
      revisarScrolls();
      $('equipo-aviso').textContent = '';
      actualizarEquipo();
      elSr.textContent = it.pregunta;
    }
    function cuentaEquipo() { return Object.keys(selEq).filter(function (k) { return selEq[k]; }).length; }
    function actualizarEquipo() {
      $('equipo-cuenta').textContent = 'Elegiste ' + cuentaEquipo() + ' de ' + item.n;
      $('equipo-aviso').textContent = '';
    }
    function alternarEquipo(i) {
      if (modo !== 'equipo' || !item.ids[i]) return;
      var id = item.ids[i];
      selEq[id] = !selEq[id];
      var b = $('equipo-lista').children[i];
      b.setAttribute('aria-pressed', selEq[id] ? 'true' : 'false');
      actualizarEquipo();
    }
    function confirmarEquipoUI() {
      if (modo !== 'equipo') return;
      var x = cuentaEquipo(), n = item.n, aviso = $('equipo-aviso');
      if (x < n) { aviso.textContent = (n - x === 1) ? 'Te falta elegir 1' : 'Te faltan elegir ' + (n - x); return; }
      if (x > n) { aviso.textContent = 'Elegí solo ' + n + ': sacá ' + (x - n); return; }
      var ids = confirmarEquipo(P, st, item, Object.keys(selEq).filter(function (k) { return selEq[k]; }));
      pushHist({ t: 'equipo', texto: 'Equipo: ' + ids.map(function (id) { return P.roles[id].nombre; }).join(', ') });
      $('equipo').hidden = true;
      st.idx++; paso();
    }

    /* ---- minijuego "azotea" (dibujo; la simulacion esta en el nucleo) ---- */
    var juego = null;
    var elJ = $('juego'), cv = $('juego-canvas'), ctx = cv.getContext('2d');
    var VW = 240, VH = 150, SUELO = 110, escalaJ = 1;
    /* arte del minijuego (arte/azotea/): se precarga al iniciar; cada elemento sin imagen se dibuja por codigo */
    var ARTE_NOMBRES = ['cielo', 'lejos', 'medio', 'techo_fachada', 'techo_tapa', 'bandera', 'mara_quieta', 'mara_corre', 'mara_salta', 'mara_cae'];
    var ARTE = {};
    ARTE_NOMBRES.forEach(function (n) {
      var r = ARTE[n] = { img: null, ok: false };
      try {
        r.img = new Image();
        r.img.onload = function () { r.ok = r.img.naturalWidth > 0; };
        r.img.onerror = function () { r.ok = false; };
        r.img.src = 'arte/azotea/' + n + '.png';
      } catch (e) { r.ok = false; }
    });
    /* con aspecto "boceto" ningun elemento usa arte: todo se dibuja por codigo, como antes de que existiera el arte */
    function arte(n) { if (juego && juego.it && juego.it.aspecto === 'boceto') return null; var r = ARTE[n]; return r && r.ok ? r.img : null; }
    var NOMBRE_ESTADO = { espera: 'Corriendo', corriendo: 'Corriendo', saltando: 'Saltando', cayendo: 'Cayendo', reapareciendo: 'Reapareciendo', fin: 'Corriendo' };
    var TITULO_MODO = { pelicula: 'Modo película: no hace falta tocar nada', juego: 'Modo juego', estados: 'Modo estados: con las costuras a la vista' };

    function detenerJuego() {
      if (juego && juego.raf) cancelAnimationFrame(juego.raf);
      juego = null;
      elJ.hidden = true;
      audio.juego(null);
    }
    function prepararJuego() {
      var m = juego.it.modo, jugable = m !== 'pelicula';
      juego.J = crearJuego(m); juego.finHecho = false; juego.last = 0;
      $('juego-caption').textContent = TITULO_MODO[m];
      $('juego-ayuda').hidden = !jugable;
      $('juego-ayuda').textContent = 'Tocá la pantalla o apretá Espacio para saltar';
      $('juego-caidas').hidden = !jugable;
      $('juego-estados').hidden = m !== 'estados';
      $('btn-juego-empezar').hidden = !jugable;
      $('btn-juego-seguir').hidden = true; $('btn-juego-otra').hidden = true;
      ajustarJuego();
    }
    function iniciarJuego(it) {
      modo = 'juego';
      elCaja.hidden = true; elMenu.hidden = true;
      juego = { it: it, J: null, last: 0, raf: 0, finT: 0, finHecho: false };
      audio.juego(it.aspecto === 'boceto' ? 'juego_boceto' : 'juego_final'); // misma pista en pelicula, juego y estados
      elJ.hidden = false;
      prepararJuego();
      juego.raf = requestAnimationFrame(bucleJuego);
    }
    function ajustarJuego() {
      if (!juego) return;
      var cs = getComputedStyle(elJ), otros = 0, gap = 8;
      Array.prototype.forEach.call(elJ.children, function (c) {
        if (c.id !== 'laptop' && !c.hidden) otros += c.offsetHeight + gap;
      });
      var aw = elJ.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 12;
      var ah = elJ.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - otros - 24;
      var w = Math.max(160, Math.min(aw, ah * 1.6)), h = w / 1.6, dpr = window.devicePixelRatio || 1;
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    function bucleJuego(ts) {
      if (!juego) return;
      var dt = juego.last ? (ts - juego.last) / 1000 : 0;
      juego.last = ts;
      if (capaAbierta || dt > 0.25) dt = 0; // en pausa mientras hay una capa abierta
      juego.J.avanzar(Math.min(dt, 0.1));
      if (juego.J.estado === 'fin' && !juego.finHecho) finJuego();
      pintarJuego();
      if (juego) juego.raf = requestAnimationFrame(bucleJuego);
    }
    function finJuego() {
      var J = juego.J, m = juego.it.modo;
      juego.finHecho = true; juego.finT = performance.now();
      if (m !== 'pelicula') { st.vars.caidas = J.caidas; st.vars.saltos = J.saltos; guardar(); }
      var seg = $('btn-juego-seguir');
      seg.hidden = false; seg.disabled = true;
      setTimeout(function () { seg.disabled = false; }, 800);
      $('btn-juego-otra').hidden = m === 'pelicula';
      $('btn-juego-empezar').hidden = true;
      $('juego-ayuda').hidden = false;
      $('juego-ayuda').textContent = 'Llegaste al final de la terraza.';
      ajustarJuego();
    }
    function pulsarJuego() {
      if (!juego) return;
      var J = juego.J;
      if (J.estado === 'fin') { if (performance.now() - juego.finT >= 800) seguirJuego(); return; }
      if (J.modo === 'pelicula') return;
      if (!J.empezado) { empezarJuego(); return; }
      J.pulsar();
    }
    function empezarJuego() {
      juego.J.empezar();
      $('btn-juego-empezar').hidden = true;
      ajustarJuego();
    }
    function seguirJuego() {
      if (!juego || !juego.finHecho) return;
      var J = juego.J, m = juego.it.modo;
      pushHist({ t: 'juego', texto: m === 'pelicula' ? 'Viste la escena (modo película).'
        : 'Jugaste la escena (modo ' + m + '): ' + J.caidas + (J.caidas === 1 ? ' caída' : ' caídas') });
      detenerJuego();
      st.idx++; paso();
    }
    function pintarJuego() {
      var J = juego.J, T = JUEGO.techos, ult = T[T.length - 1], ver = juego.it.modo === 'estados';
      var s = cv.width / VW; escalaJ = s;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.setLineDash([]);
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#F3EEE3'; ctx.fillRect(0, 0, VW, VH);
      var cam = Math.min(Math.max(J.x - 70, -12), ult.x1 - VW + 40);
      var imgCielo = arte('cielo');
      if (imgCielo) ctx.drawImage(imgCielo, 0, 0, 480, 300, 0, 0, VW, VH);
      var par = [['lejos', 0.25], ['medio', 0.5]];
      for (var pi = 0; pi < par.length; pi++) {
        var imgP = arte(par[pi][0]);
        if (!imgP) continue;
        var po = -(((cam * par[pi][1]) % 480) + 480) % 480; // en (-480, 0]
        var pox = Math.round(po * s) / s;
        ctx.drawImage(imgP, 0, 0, 960, 300, pox, 0, 480 + 1 / s, VH);
        ctx.drawImage(imgP, 0, 0, 960, 300, pox + 480, 0, 480 + 1 / s, VH);
      }
      // Sombra bajo la línea de techo: sin esto el decorado lejano rellena
      // los huecos y parecen edificios en vez de vacío.
      if (imgCielo) {
        var gv = ctx.createLinearGradient(0, SUELO - 4, 0, VH);
        gv.addColorStop(0, 'rgba(43,32,52,0)');
        gv.addColorStop(0.35, 'rgba(43,32,52,0.6)');
        gv.addColorStop(1, 'rgba(43,32,52,0.85)');
        ctx.fillStyle = gv;
        ctx.fillRect(0, SUELO - 4, VW, VH - SUELO + 4);
      }
      ctx.lineWidth = 2 / s; ctx.strokeStyle = '#111';
      var imgFach = arte('techo_fachada');
      T.forEach(function (r) {
        var x0 = r.x0 - cam, w = r.x1 - r.x0;
        if (x0 > VW || x0 + w < 0) return;
        if (imgFach) {
          ctx.save();
          ctx.beginPath(); ctx.rect(x0, SUELO, w, VH - SUELO); ctx.clip();
          for (var tx = 0; tx < w; tx += 64) {
            var dx = Math.round((x0 + tx) * s) / s;
            ctx.drawImage(imgFach, 0, 0, 128, 80, dx, SUELO, 64 + 1 / s, 40);
          }
          ctx.restore();
          return;
        }
        ctx.fillStyle = '#fff'; ctx.fillRect(x0, SUELO, w, VH - SUELO); ctx.strokeRect(x0, SUELO, w, VH - SUELO);
        ctx.lineWidth = 1 / s; ctx.fillStyle = '#F3EEE3';
        for (var wx = x0 + 10; wx < x0 + w - 14; wx += 22) {
          for (var wy = SUELO + 14; wy < VH - 10; wy += 18) { ctx.fillRect(wx, wy, 10, 9); ctx.strokeRect(wx, wy, 10, 9); }
        }
        ctx.lineWidth = 2 / s;
      });
      // bandera de llegada
      // un poco a la derecha de donde frena Mara (x1 - 10) para que no la tape; con la camara tope (x1 - VW + 40) queda en pantalla x = VW - 44
      var fx = ult.x1 - 4 - cam, imgBand = arte('bandera');
      if (imgBand) {
        if (fx > -24 && fx < VW + 24) ctx.drawImage(imgBand, 0, 0, 48, 64, fx - 12, SUELO - 32, 24, 32);
      } else {
        ctx.beginPath(); ctx.moveTo(fx, SUELO); ctx.lineTo(fx, SUELO - 26); ctx.stroke();
        ctx.fillStyle = '#1D9E75'; ctx.beginPath(); ctx.moveTo(fx, SUELO - 26); ctx.lineTo(fx + 12, SUELO - 21); ctx.lineTo(fx, SUELO - 16); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // zonas de salto (ayuda tras varias caidas en el mismo hueco)
      for (var g = 0; g < T.length - 1; g++) {
        var z = J.zona(g);
        if (!z) continue;
        var zx = z.x0 - cam, zw = z.x1 - z.x0;
        ctx.save();
        ctx.beginPath(); ctx.rect(zx, SUELO, zw, 12); ctx.clip();
        ctx.fillStyle = '#F3EEE3'; ctx.fillRect(zx, SUELO, zw, 12);
        ctx.strokeStyle = '#D85A30'; ctx.lineWidth = 1.5 / s;
        for (var hx = zx - 12; hx < zx + zw; hx += 5) { ctx.beginPath(); ctx.moveTo(hx, SUELO + 12); ctx.lineTo(hx + 12, SUELO); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = '#D85A30'; ctx.lineWidth = 1.5 / s; ctx.strokeRect(zx, SUELO, zw, 12);
        ctx.font = 'bold 11px Consolas, Menlo, monospace'; ctx.textAlign = 'center';
        var lw = ctx.measureText('Saltá acá').width + 6, lx = zx + zw / 2;
        ctx.fillStyle = '#fff'; ctx.fillRect(lx - lw / 2, SUELO + 14, lw, 15);
        ctx.strokeStyle = '#111'; ctx.lineWidth = 1 / s; ctx.strokeRect(lx - lw / 2, SUELO + 14, lw, 15);
        ctx.fillStyle = '#111'; ctx.fillText('Saltá acá', lx, SUELO + 25);
      }
      ctx.strokeStyle = '#111';
      var mx = J.x - cam, my = SUELO - J.y;
      dibujarMara(mx, my, J);
      if (ver) {
        // contornos de colision con colchon claro debajo para que se lean sobre el arte pintado
        ctx.setLineDash([]); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4 / s;
        T.forEach(function (r) { ctx.strokeRect(r.x0 - cam, SUELO, r.x1 - r.x0, 40); });
        ctx.setLineDash([4 / s * 1.5, 3 / s * 1.5]); ctx.lineWidth = 1.5 / s; ctx.strokeStyle = '#0E6B4F';
        T.forEach(function (r) { ctx.strokeRect(r.x0 - cam, SUELO, r.x1 - r.x0, 40); });
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4 / s; ctx.strokeRect(mx - 5, my - 30, 10, 30);
        ctx.lineWidth = 1.5 / s; ctx.strokeStyle = '#D85A30'; ctx.strokeRect(mx - 5, my - 30, 10, 30);
        var txt = NOMBRE_ESTADO[J.estado];
        ctx.font = 'bold 9px Consolas, Menlo, monospace'; ctx.textAlign = 'center';
        var tw2 = ctx.measureText(txt).width + 6;
        ctx.fillStyle = '#fff'; ctx.fillRect(mx - tw2 / 2, my - 47, tw2, 12);
        ctx.lineWidth = 1 / s; ctx.strokeStyle = '#111'; ctx.strokeRect(mx - tw2 / 2, my - 47, tw2, 12);
        ctx.fillStyle = '#111'; ctx.fillText(txt, mx, my - 38);
      }
      if (J.ayudaT > 0) {
        var msg = 'Este salto lo hizo el juego por vos';
        ctx.font = 'bold 9px Consolas, Menlo, monospace'; ctx.textAlign = 'center';
        var mw = ctx.measureText(msg).width + 10;
        ctx.fillStyle = '#fff'; ctx.fillRect(VW / 2 - mw / 2, 6, mw, 15);
        ctx.strokeStyle = '#111'; ctx.lineWidth = 2 / s; ctx.strokeRect(VW / 2 - mw / 2, 6, mw, 15);
        ctx.fillStyle = '#111'; ctx.fillText(msg, VW / 2, 17);
      }
      // HUD en el DOM
      $('juego-caidas').textContent = 'Caídas: ' + J.caidas;
      if (!$('juego-estados').hidden) {
        var cur = NOMBRE_ESTADO[J.estado];
        Array.prototype.forEach.call($('juego-estados').children, function (c) { c.classList.toggle('actual', c.textContent === cur); });
      }
    }
    function dibujarMara(x, y, J) {
      var s = escalaJ, est = J.estado, cae = est === 'cayendo', salta = est === 'saltando';
      if (est === 'reapareciendo' && !reducido && Math.floor(J.tEstado * 14) % 2) return;
      var ph = J.x * 0.22, t = J.t;
      var pose = null, fr = 0, nimg;
      if (cae) { pose = 'mara_cae'; fr = Math.floor(t * 3) % 2; }
      else if (salta) { pose = 'mara_salta'; fr = J.vy > 0 ? 0 : 1; }
      else if (!J.empezado) { pose = 'mara_quieta'; }
      else { pose = 'mara_corre'; fr = Math.floor((((ph / (Math.PI * 2)) % 1) + 1) % 1 * 8) % 8; }
      nimg = arte(pose);
      if (nimg) {
        ctx.save();
        ctx.translate(x, y - 8);
        if (cae) ctx.rotate(Math.sin(t * 9) * 0.6);
        // celda de 96x96 px dibujada a 48x48 u, ancla en los pies (centro inferior)
        ctx.drawImage(nimg, 96 * fr, 0, 96, 96, -24, -40, 48, 48);
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.translate(x, y - 8);
      if (cae) ctx.rotate(Math.sin(t * 9) * 0.6);
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2 / s;
      function lin(a, b, c, d) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
      if (cae) {
        var a1 = Math.sin(t * 16) * 1.2, a2 = Math.sin(t * 16 + 2) * 1.2;
        lin(0, 0, Math.sin(a1) * 9, Math.cos(a1) * 9); lin(0, 0, Math.sin(a2) * 9, Math.cos(a2) * 9);
        lin(0, -10, Math.sin(a2 + 3) * 8, -10 - Math.abs(Math.cos(a1)) * 6); lin(0, -10, Math.sin(a1 + 3) * 8, -10 - Math.abs(Math.cos(a2)) * 6);
      } else if (salta) {
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(5, 3); ctx.lineTo(-1, 7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(3, 5); ctx.lineTo(-3, 7); ctx.stroke();
        lin(0, -10, 6, -17); lin(0, -10, -4, -16);
      } else {
        var quieto = !J.empezado, a = quieto ? 0 : Math.sin(ph) * 0.9;
        lin(0, 0, Math.sin(a) * 9, Math.cos(a) * 9); lin(0, 0, -Math.sin(a) * 9, Math.cos(a) * 9);
        lin(0, -10, -Math.sin(a) * 6, -10 + Math.cos(a) * 6); lin(0, -10, Math.sin(a) * 6, -10 + Math.cos(a) * 6);
      }
      ctx.fillStyle = '#D85A30'; ctx.fillRect(-4.5, -12, 9, 12); ctx.strokeRect(-4.5, -12, 9, 12);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -17.5, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(2, -18, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /* ---- eventos ---- */
    /* ---- interruptor de sonido (barra, pantalla de inicio y Historial; en pantallas angostas la barra no lo muestra) ---- */
    var botonesSonido = ['btn-sonido', 'btn-sonido-inicio', 'btn-sonido-hist'].map($);
    function pintarSonido() {
      var on = audio.sonidoActivo();
      botonesSonido.forEach(function (b) {
        b.textContent = 'Sonido: ' + (on ? 'sí' : 'no');
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    botonesSonido.forEach(function (b) {
      b.addEventListener('click', function () {
        audio.sonido(!audio.sonidoActivo()); pintarSonido();
        if (b.id === 'btn-sonido' && b.blur) b.blur(); // con el foco ahi, Espacio lo volveria a apretar en vez de avanzar
      });
    });
    pintarSonido();

    /* ---- portada opcional de la pantalla de inicio: arte_web/ui/portada.webp, o arte/ui/portada.png ---- */
    resolverImg('ui', 'portada', null, function (url) {
      if (!url) return; // sin portada la pantalla de inicio queda como siempre
      var img = $('portada').querySelector('img');
      img.src = url;
      $('portada').hidden = false;
      $('inicio').classList.add('con-portada');
    });

    ponerPapel('servilleta_hoja', '--img-hoja', 'arte-hoja');
    ponerPapel('servilleta_nota', '--img-nota', 'arte-nota');

    elFrame.addEventListener('click', function (e) {
      if (e.target.closest('button')) return;
      siguiente();
    });
    $('titulo').addEventListener('click', siguiente);
    $('carta').addEventListener('click', siguiente);
    $('btn-servilleta').addEventListener('click', abrirServilleta);
    $('btn-servilleta-cerrar').addEventListener('click', cerrarModalLigero);
    $('btn-equipo-confirmar').addEventListener('click', confirmarEquipoUI);
    elJ.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      e.preventDefault();
      pulsarJuego();
    });
    $('btn-juego-empezar').addEventListener('click', function () { if (juego) empezarJuego(); });
    $('btn-juego-seguir').addEventListener('click', seguirJuego);
    $('btn-juego-otra').addEventListener('click', function () { if (juego) { prepararJuego(); this.blur(); } });
    $('btn-historial').addEventListener('click', abrirHistorial);
    $('btn-historial-cerrar').addEventListener('click', cerrarModalLigero);
    $('btn-reiniciar').addEventListener('click', function () { abrir('confirmar'); $('btn-no').focus(); });
    $('btn-no').addEventListener('click', cerrarModalLigero);
    $('btn-si').addEventListener('click', function () {
      borrarGuardado(); st = estadoInicial();
      if (REV) { cerrarCapas(); empezar(st); } else pantallaInicio();
    });
    $('btn-empezar').addEventListener('click', function () { borrarGuardado(); empezar(estadoInicial()); });
    $('btn-continuar').addEventListener('click', function () {
      var g = cargarGuardado();
      if (g) empezar(g, true); else empezar(estadoInicial());
    });
    $('btn-comprobante').addEventListener('click', generarComprobante);
    $('comp-nombre').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); generarComprobante(); } });
    $('btn-comp-imagen').addEventListener('click', descargarImagen);
    $('btn-comp-imprimir').addEventListener('click', function () { window.print(); });
    $('btn-comp-copiar').addEventListener('click', copiarCodigo);
    $('btn-comp-volver').addEventListener('click', function () { abrir('resumen'); });
    $('btn-rejugar').addEventListener('click', function () { borrarGuardado(); empezar(estadoInicial()); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (capaAbierta === 'historial' || capaAbierta === 'confirmar' || capaAbierta === 'servilleta') { e.preventDefault(); cerrarModalLigero(); }
        return;
      }
      if (capaAbierta) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (modo === 'equipo') {
        if (/^[1-9]$/.test(e.key)) { e.preventDefault(); alternarEquipo(parseInt(e.key, 10) - 1); }
        return; // Espacio y Enter solo actuan sobre el boton enfocado
      }
      if (modo === 'juego') {
        if ((e.key === ' ' || e.key === 'Spacebar') && !(e.target && e.target.tagName === 'BUTTON')) {
          e.preventDefault();
          if (!e.repeat) pulsarJuego();
        }
        return;
      }
      if (/^[1-9]$/.test(e.key) && modo === 'menu') { e.preventDefault(); elegirOpcion(parseInt(e.key, 10) - 1); return; }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Spacebar') {
        var t = e.target;
        if (t && (t.tagName === 'BUTTON' || t.tagName === 'A')) return;
        e.preventDefault();
        siguiente();
      }
    });

    var HAY_DVH = !!(window.CSS && CSS.supports && CSS.supports('height', '100dvh'));
    function escalar() {
      // Sin dvh, 1vh mide el alto con la barra del navegador escondida y el borde de abajo queda tapado: se usa el alto visible real.
      if (!HAY_DVH) document.documentElement.style.setProperty('--vh1', (window.innerHeight / 100) + 'px');
      var w = elStage.getBoundingClientRect().width;
      document.documentElement.style.setProperty('--u', (w / 100) + 'px');
      ajustarJuego();
      revisarScrolls();
    }
    window.addEventListener('resize', escalar);
    window.addEventListener('orientationchange', escalar);
    escalar();

    if (REV) { st = estadoInicial(); empezar(st); }
    else pantallaInicio(); // el jugador elige Continuar o Empezar de nuevo
  }

  function mostrarErrores(errs) {
    var c = $('errores'), l = $('errores-lista');
    l.innerHTML = '';
    errs.forEach(function (e) {
      var f = el('div', 'error-fila');
      f.appendChild(el('strong', null, e.linea ? 'Línea ' + e.linea : 'Guion'));
      f.appendChild(el('p', null, e.mensaje));
      if (e.texto) f.appendChild(el('code', null, e.texto));
      l.appendChild(f);
    });
    c.hidden = false;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciarUI);
  else iniciarUI();
})(typeof window !== 'undefined' ? window : globalThis);
