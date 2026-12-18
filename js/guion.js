// Guion del juego. Editá el texto entre las comillas invertidas (`...`).
// No uses el carácter ` (comilla invertida) ni la secuencia ${ dentro del texto.
// Formato: ver LEEME.md
window.GUION = String.raw`
// ¿Quién hace un videojuego? — Acto 1
// Formato: ver LEEME.md

[personaje vera "Vera" #D85A30]
[personaje tomi "Tomi" #1D9E75]
[personaje caro "Caro" #534AB7]

// Clave del comprobante (ver LEEME.md). Cambiarla invalida los códigos ya emitidos.
[clave azotea-2027]

== inicio
[titulo Acto 1 · La salida del cine]
[fondo cine]
[ambiente calle]
[musica cine]
[ilustracion salida]
: Sábado a la noche. Termina la función de "La última azotea" y la gente sale despacio.
[entra tomi der]
[entra vera izq]
tomi/feliz: Qué peliculón. Hacía rato que no salía así del cine.
vera/feliz: La persecución por las terrazas... todavía tengo el corazón acá.
tomi/neutral: ¿La parte en que Mara salta de un edificio al otro? Yo dejé de respirar.
[ilustracion fuera]
: Vos sos Vera. Estudiás animación, y hay algo de esa escena que no te podés sacar de la cabeza.
? ¿Qué fue lo que más te quedó?
* Cómo se mueve Mara: el peso, la carrera, el salto -> gusto_movimiento
* La cámara, que la sigue pegada y después se abre -> gusto_camara
* El sonido: los pasos, el viento, el silencio en el aire -> gusto_sonido

== gusto_movimiento
[set gusto movimiento]
vera/dibujando: El salto. Se nota el peso: toma carrera, se agacha, y recién ahí despega.
tomi/neutral: Eso es lo tuyo, ¿no? Alguien se sentó a animar eso cuadro por cuadro.
vera/neutral: Un equipo de animación entero. Y repitieron ese plano hasta que quedó.
[ir quien_lo_hizo]

== gusto_camara
[set gusto cámara]
vera/feliz: La cámara. Va pegada a la espalda de Mara y, cuando salta, se abre y ves toda la ciudad.
tomi/duda: Pero es un dibujo. No hay cámara.
vera/neutral: Hay alguien que decide el encuadre igual. En animación eso se arma antes de animar: se llama layout.
[ir quien_lo_hizo]

== gusto_sonido
[set gusto sonido]
vera/feliz: El sonido. Los pasos sobre la chapa, el viento, y cuando salta se corta todo. Silencio.
tomi/neutral: Ni me di cuenta de que se cortaba.
vera/neutral: Por eso funciona. Hay gente de sonido que grabó cada paso y eligió ese silencio.
[ir quien_lo_hizo]

== quien_lo_hizo
tomi/duda: Igual, pará. Antes de que Mara se mueva, alguien la tuvo que... ¿fabricar?
tomi/neutral: El muñeco, digo. ¿Eso también lo hace el que anima?
? ¿Qué le contestás?
* No. Primero la modelan y le arman un esqueleto con controles. Recién después se anima -> rig_ok
* Sí, la persona que anima hace el personaje completo -> rig_mal_animador
* Eso lo resuelve la directora, que es la que decide todo -> rig_mal_directora

== rig_ok
[acierto rigging]
vera/neutral: No. Alguien la diseña, otra persona la modela y otra le arma el esqueleto con los controles. Eso es el rigging.
vera/feliz: Recién ahí llega animación y la hace moverse.
[ir la_cadena]

== rig_mal_animador
[error rigging]
vera/neutral: Sí, la persona que anima hace todo el personaje.
vera/verguenza: ...No, mentira. En la facu lo vimos: una persona la diseña, otra la modela y otra le arma el esqueleto con los controles. Eso es el rigging.
vera/neutral: Animación recibe el personaje ya listo para mover.
[ir la_cadena]

== rig_mal_directora
[error rigging]
vera/neutral: Eso lo resuelve la directora.
vera/duda: ...Bueno, no. La directora decide cómo tiene que ser, pero no la construye.
vera/neutral: Una persona la diseña, otra la modela y otra le arma el esqueleto con los controles. Eso es el rigging. Después recién se anima.
[ir la_cadena]

== la_cadena
tomi/neutral: O sea que es una cadena.
vera/neutral: Diseño, modelado, rigging, animación, luz, sonido, edición. Cada plano pasa por todas esas manos.
tomi/feliz: Y pensar que la escena duró cuarenta segundos.
tomi/entusiasmo: ¿Sabés qué? Esto sería un juegazo. Vos manejando a Mara por las terrazas.
[reaccion vera susto]
vera/sorpresa: ¿Un videojuego?
tomi/neutral: Obvio. Y no debe ser tan difícil: la película ya está hecha. Agarrás la escena y le ponés botones.
? ¿Vos qué pensás?
* Tiene sentido. Lo difícil ya está hecho: el personaje, la ciudad, la animación -> pred_facil
* No sé... en la peli Mara siempre salta en el momento justo. ¿Y si el que juega no salta? -> pred_duda
* Ni idea. Yo casi nunca jugué a nada -> pred_nose

== pred_facil
[set predicción "es fácil: ya está casi todo hecho"]
vera/neutral: Puede ser. El personaje ya existe, la ciudad también, el salto está animado.
[reaccion tomi salto]
tomi/feliz: ¿Ves? Dos semanas de trabajo y listo.
[ir llamar_caro]

== pred_duda
[set predicción "algo no cierra: ¿y si el jugador no salta?"]
vera/pensando: En la peli Mara salta siempre en el momento justo. ¿Y si el que juega no salta?
tomi/duda: Se cae, supongo.
vera/duda: ¿Y la caída quién la anima? ¿Y después qué pasa, vuelve a empezar?
tomi/neutral: ...No tengo idea.
[ir llamar_caro]

== pred_nose
[set predicción "no sé: casi nunca jugué"]
vera/neutral: Ni idea. Yo casi nunca jugué a nada.
tomi/risa: Yo tampoco tanto, eh. Miro jugar a mi primo, que cuenta.
vera/feliz: No, no cuenta.
[ir llamar_caro]

== llamar_caro
vera/feliz: Pará. Caro trabaja en un estudio de videojuegos.
tomi/duda: ¿Caro, la que estudiaba con vos?
vera/neutral: Esa. Se recibió de animación y hace dos años que anima personajes para juegos.
: Le escribís. La respuesta llega antes de que guardes el teléfono.
: Caro: "¿Ponerle botones a una película? Jajaja. Mañana a las seis en el bar de la esquina. Denme una noche, que les armo algo para mostrarles."
tomi/duda: ¿Por qué se ríe?
vera/feliz: Vamos a averiguarlo.
[ir acto2]

// ---------------------------------------------------------------
// Acto 2 · El bar
// ---------------------------------------------------------------

== acto2
[titulo Acto 2 · El bar]
[sale vera]
[sale tomi]
[fondo bar]
[ambiente bar]
[musica bar]
[ilustracion bar]
: Al otro día, a las seis. El bar de la esquina está casi vacío. Caro los espera en una mesa del fondo, con la notebook cerrada y una servilleta desplegada.
[entra caro der]
[entra vera izq]
[entra tomi centro]
caro/feliz: A ver, los cineastas. Cuéntenme el plan.
tomi/feliz: Fácil. Agarramos la persecución de "La última azotea" y la hacemos jugable. La escena ya existe.
[ilustracion fuera]
caro/explicando: Perfecto. Les muestro algo. Lo armé anoche, con rectángulos y un muñequito de palitos.
: Caro abre la notebook. En la pantalla, un muñequito corre por una terraza.
caro/neutral: Primero mírenla como si fuera la película. No toquen nada.
[jugar azotea pelicula boceto]
[reaccion tomi salto]
tomi/sorpresa: ¡Es la escena! Fea, pero es la escena.
caro/neutral: Salta siempre en el mismo lugar, ¿vieron? Alguien decidió ese momento y quedó así para siempre. Eso es el cine.
caro/feliz: Ahora la misma escena, pero el salto es tuyo, Vera. Un solo botón.
[jugar azotea juego boceto]
[si caidas > 0 -> se_cayo]
[ir no_se_cayo]

== se_cayo
caro/feliz: Te caíste.
[reaccion vera temblor]
vera/duda: Salté tarde.
caro/neutral: Y fijate lo que pasó después: Mara cayó, y apareció otra vez en la terraza. En la película eso no existe.
[ir quien_decide]

== no_se_cayo
[reaccion vera salto]
caro/apoyo: Ni una caída. Bien ahí.
tomi/der_duda: ¿Y si se caía?
caro/neutral: Aparecía otra vez en la terraza y seguía. En la película eso no existe.
[ir quien_decide]

== quien_decide
caro/neutral: Alguien tuvo que decidir qué pasa cuando el que juega falla. Y qué tan ancho es el hueco, y qué tan alto salta Mara, para que cueste pero se pueda.
? ¿Quién toma esas decisiones en un equipo?
* La directora, igual que en la película -> gd_mal_directora
* Alguien que se dedica a diseñar las reglas del juego -> gd_ok
* La persona que anima el salto -> gd_mal_animacion

== gd_ok
[acierto diseño_juego]
caro/feliz: Eso. Se llama diseño de juego. En los estudios le dicen game designer.
caro/neutral: No dibuja ni programa. Decide las reglas: qué puede hacer el que juega, qué pasa si falla, cuándo gana.
[ir carta_diseño]

== gd_mal_directora
[error diseño_juego]
caro/neutral: En un juego también hay dirección, pero estas decisiones son de otro rol, que en el cine no existe.
caro/neutral: Se llama diseño de juego. Decide las reglas: qué puede hacer el que juega, qué pasa si falla, cuándo gana.
[ir carta_diseño]

== gd_mal_animacion
[error diseño_juego]
caro/neutral: Vos animás el salto, pero no decidís cuánto salta. A vos te llega un pedido: "el salto dura medio segundo y llega hasta acá".
caro/neutral: Ese pedido lo arma otro rol: diseño de juego. Decide las reglas: qué puede hacer el que juega, qué pasa si falla, cuándo gana.
[ir carta_diseño]

== carta_diseño
[rol diseño_juego "Diseño de juego" "Decide las reglas: qué puede hacer quien juega, qué pasa si falla y cuándo gana." "No tiene equivalente directo. Lo más cercano es el guion, pero escrito para lo que hace el jugador."]
: Caro anota el rol en la servilleta.
tomi/pensando: Bueno, pero las reglas son ideas. ¿Quién hace que cuando Vera aprieta el botón, Mara salte?
caro/neutral: Programación. Alguien escribe: "si aprieta el botón y está apoyada en el piso, que salte". Si nadie lo escribe, no pasa nada.
caro/neutral: En una película, lo que animaste es lo que se ve. Acá, lo que animaste se ve solo cuando el programa lo llama.
[rol programación "Programación" "Escribe el comportamiento del juego: qué pasa con cada botón, cada choque y cada regla." "No tiene equivalente directo. En cine nada tiene que reaccionar al espectador."]
vera/duda: Pará. Si yo salto cuando quiero... la animación del salto no puede ser un plano. No sabés cuándo empieza.
caro/feliz: Ahí está. Para alguien de animación, esa es la diferencia más grande. Jugala de nuevo, ahora con las costuras a la vista.
[jugar azotea estados boceto]
caro/explicando: ¿Viste el cartel arriba de Mara? Corriendo, saltando, cayendo.
caro/neutral: En un juego no animás planos: animás estados. Un ciclo de carrera que se repite, un salto, una caída. Y el juego pasa de uno a otro según lo que haga el que juega.
? Mara está corriendo y el jugador aprieta saltar en cualquier momento del ciclo. ¿Qué necesita la animación?
* Que el salto pueda arrancar desde cualquier punto de la carrera sin que se note el corte -> estados_ok
* Que el jugador espere a que termine el ciclo de carrera -> estados_mal_espera
* Una animación de salto distinta para cada cuadro de la carrera -> estados_mal_muchas

== estados_ok
[acierto animación_juego]
[reaccion vera asentir]
caro/feliz: Exacto. Eso se llama transición, y es la mitad del trabajo.
caro/neutral: Y ojo con la anticipación. En cine es oro. Acá, si Mara tarda en despegar, el que juega siente que el botón no anda.
[ir carta_animacion]

== estados_mal_espera
[error animación_juego]
caro/neutral: Imaginalo: apretás, Mara sigue corriendo un rato, y te caés. Le echás la culpa al juego, y con razón.
caro/neutral: Tiene que responder ya. Por eso el salto arranca desde cualquier punto de la carrera, con una transición que disimula el corte.
[ir carta_animacion]

== estados_mal_muchas
[error animación_juego]
caro/neutral: Serían decenas de saltos para un solo personaje. No se termina nunca.
caro/neutral: Se resuelve con una transición: una sola animación de salto, y el juego la mezcla con la carrera desde el punto en que esté.
[ir carta_animacion]

== carta_animacion
[rol animación_juego "Animación de juego" "Anima estados (quieto, correr, saltar, caer) y las transiciones entre ellos, para que el personaje responda al instante." "Animación de personajes, pero ahí se trabaja por plano y con la cámara decidida."]
tomi/der_duda: ¿Y los rectángulos de colores que aparecieron?
caro/neutral: Eso es lo que el juego "toca". Mara puede tener capa, pelo largo, lo que quieran. Para el juego es esa caja.
tomi/neutral: Listo. Entonces Vera anima a Mara como siempre y se la pasa al que programa.
caro/neutral: ¿Y si al meterla en el juego se ve mal? El pelo le atraviesa la espalda, el personaje pesa demasiado y todo va a los saltos.
? ¿De quién es ese problema?
* De la animadora: que la rehaga -> at_mal_animadora
* Del programador: que lo arregle con código -> at_mal_programador
* De alguien que entiende de las dos cosas y hace de puente -> at_ok

== at_ok
[acierto arte_técnico]
caro/feliz: Eso. Arte técnico. Conoce las herramientas de arte y también cómo funciona el juego por dentro.
[ir carta_arte_tecnico]

== at_mal_animadora
[error arte_técnico]
caro/neutral: La animación puede estar perfecta y fallar igual, porque el problema está en cómo entra al juego.
caro/neutral: Para eso hay un rol que hace de puente: arte técnico. Conoce las herramientas de arte y también cómo funciona el juego por dentro.
[ir carta_arte_tecnico]

== at_mal_programador
[error arte_técnico]
caro/neutral: El que programa las reglas no sabe por qué el pelo atraviesa la espalda, ni tiene por qué saberlo.
caro/neutral: Para eso hay un rol que hace de puente: arte técnico. Conoce las herramientas de arte y también cómo funciona el juego por dentro.
[ir carta_arte_tecnico]

== carta_arte_tecnico
[rol arte_técnico "Arte técnico" "Hace de puente entre arte y programación: logra que personajes, esqueletos y efectos funcionen dentro del juego sin volverlo lento." "Dirección técnica de personajes: quienes arman rigs y herramientas para el equipo de animación."]
caro/feliz: Mucha gente de animación termina ahí. Si te gusta el rigging y no le tenés miedo a lo técnico, es de lo más buscado.
vera/duda: ¿Y la cámara? En la peli se abría justo en el salto.
caro/neutral: Acá nadie sabe cuándo es el salto. Así que se diseña y se programa una cámara que sigue a Mara sola y nunca la pierde.
tomi/der_duda: Otra cosa. En la película nadie me avisa nada. Acá, ¿cómo sé qué botón apretar, o cuántas veces me caí?
caro/neutral: Interfaz. Todo lo que el juego le dice al que juega: el botón, el contador de caídas, el cartel de "llegaste".
[rol interfaz "Interfaz" "Diseña lo que el juego le comunica a quien juega: botones, indicadores, menús y carteles." "Títulos y gráfica en pantalla, pero acá se usan mientras se juega."]
caro/neutral: Última. La película se termina, la volvés a ver y es igual. ¿De cuántas formas se puede jugar esta escena?
tomi/der_neutral: Dos. Saltás o no saltás.
caro/contando: Saltás antes, saltás tarde, apretás veinte veces seguidas, no tocás nada por cinco minutos, girás el celular en el aire...
? ¿Quién se ocupa de probar todo eso?
* Nadie en especial: el que programa va probando -> qa_mal_programa
* Gente dedicada a jugar buscando lo que se rompe y a anotarlo -> qa_ok
* El público, cuando el juego sale -> qa_mal_publico

== qa_ok
[acierto testeo]
caro/feliz: Eso. Testeo. En los estudios le dicen QA.
caro/neutral: No es jugar por jugar. Es buscar lo que se rompe, anotar cómo repetirlo y revisar que quede arreglado.
[ir carta_testeo]

== qa_mal_programa
[error testeo]
caro/neutral: El que programa prueba que funcione lo que hizo. No se le ocurre girar el celular en el aire.
caro/neutral: Para eso hay gente dedicada: testeo, o QA. Buscan lo que se rompe, anotan cómo repetirlo y revisan que quede arreglado.
[ir carta_testeo]

== qa_mal_publico
[error testeo]
caro/neutral: Si lo encuentra el público, ya es tarde: el juego salió roto y eso es lo primero que se comenta.
caro/neutral: Se prueba antes, con gente dedicada: testeo, o QA. Buscan lo que se rompe, anotan cómo repetirlo y revisan que quede arreglado.
[ir carta_testeo]

== carta_testeo
[rol testeo "Testeo (QA)" "Juega buscando lo que se rompe, anota cómo repetir cada error y verifica que quede arreglado." "No tiene equivalente directo. Una película no cambia según quién la mire."]
tomi/duda: Pará, que voy contando en la servilleta. Diseño de juego, programación, animación de juego, arte técnico, interfaz, testeo. Seis.
vera/neutral: Y los de la película siguen estando: diseño de personajes, modelado, rigging, sonido.
caro/neutral: Y todavía no hablamos de quién arma la ciudad para que se pueda jugar, ni de quién coordina a toda esa gente.
tomi/der_neutral: O sea que no eran dos semanas.
caro/ironia: No eran dos semanas.
vera/entusiasmo: ¿Y si lo hacemos igual? Algo chiquito. Una terraza, un salto.
caro/feliz: Entonces hay que armar equipo. Pasame la servilleta.
[ir acto3]

// ---------------------------------------------------------------
// Acto 3 · La servilleta
// ---------------------------------------------------------------

== acto3
[titulo Acto 3 · La servilleta]
[ilustracion servilleta]
caro/neutral: Antes de armar equipo, a esta servilleta le faltan nombres. Les dije que no habíamos hablado de quién arma la ciudad.
caro/neutral: En la película, la ciudad se dibuja para que se vea bien desde la cámara. Acá alguien la recorre: cada terraza tiene que quedar a una distancia que se pueda saltar.
[rol diseño_niveles "Diseño de niveles" "Arma los espacios que se recorren: dónde va cada terraza, cada hueco y cada obstáculo, para que el recorrido se entienda y vaya creciendo en dificultad." "Escenografía y layout, pero pensados para que alguien los recorra y no solo los mire."]
tomi/duda: ¿Y el que coordina?
caro/neutral: Producción. No hace el juego: hace que se pueda hacer. Arma el plan, ordena quién necesita qué de quién y avisa cuando algo no llega.
[rol producción "Producción" "Organiza el trabajo del equipo: plazos, prioridades y quién necesita qué de quién para poder avanzar." "Producción. Es el rol que más se parece entre las dos industrias."]
vera/neutral: Y faltan los que ya conocemos de la película.
caro/neutral: Arte: alguien tiene que diseñar y construir a Mara y las terrazas. Y sonido, que acá tiene una vuelta más.
[rol arte "Arte de personajes y entornos" "Diseña y construye lo que se ve: personajes, escenarios y objetos, listos para usarse dentro del juego." "Diseño de personajes, modelado y fondos. El oficio es el mismo; cambian los límites técnicos."]
[rol sonido "Sonido" "Crea la música y los efectos, que tienen que reaccionar a lo que pasa: un paso por cada pisada, un golpe si te caés." "Diseño de sonido y música, pero acá nadie sabe de antemano cuándo suena cada cosa."]
tomi/feliz: Diez. En la servilleta ya no entra nada más.
caro/neutral: Ahora la parte fea. Esto es un proyecto de tres meses, a pulmón. Vera anima. La programación la consigo yo: un compañero del estudio nos da una mano.
caro/neutral: Aparte de ellos dos, podemos sumar a tres personas. No más.
vera/duda: ¿Tres? Quedan ocho roles.
caro/feliz: Bienvenida a los videojuegos. En un equipo chico cada persona cubre más de un rol, y lo que nadie cubre se nota.
[ilustracion fuera]
[equipo 3 "¿A quiénes sumás al equipo? Elegí tres." diseño_juego arte_técnico interfaz testeo diseño_niveles producción arte sonido]
: Caro mira la servilleta marcada.
[si equipo no_tiene diseño_juego -> sin_diseño]
[si equipo no_tiene arte -> sin_arte]
[si equipo no_tiene producción -> sin_produccion]
[ir equipo_solido]

== sin_diseño
[set aviso "nadie decide las reglas"]
caro/duda: No pusiste a nadie en diseño de juego.
tomi/neutral: Las reglas las decidimos entre todos, charlando.
caro/anotando: Puede funcionar. O pueden pasar tres meses discutiendo qué tan alto salta Mara. Anotalo y vemos.
[ir orden]

== sin_arte
[set aviso "nadie construye a Mara ni las terrazas"]
caro/duda: Nadie en arte. ¿Quién hace a Mara?
vera/duda: ...¿Yo?
caro/anotando: Vos animás. Si además modelás el personaje y las terrazas, vas a animar menos y peor. Anotalo y vemos.
[ir orden]

== sin_produccion
[set aviso "nadie coordina"]
caro/neutral: Sin producción. En un equipo de cinco se puede: alguien lo hace de a ratos, y casi siempre mal.
[reaccion tomi salto]
tomi/orgullo: Coordino yo.
caro/anotando: Anotalo y vemos.
[ir orden]

== equipo_solido
[set aviso "ninguno: reglas, arte y coordinación cubiertos"]
caro/feliz: Alguien que decide las reglas, alguien que construye y alguien que coordina. Es un equipo razonable.
caro/neutral: Igual dejaste cinco roles afuera. Ese trabajo no desaparece: lo va a hacer alguien de a ratos, o no lo va a hacer nadie.
[ir orden]

== orden
caro/neutral: Última cosa antes de irnos. En la película el trabajo va en fila: se diseña, se modela, se arma el rig, se anima, se ilumina. Cada uno espera al anterior.
caro/neutral: Acá es distinto. Vera: para empezar a animar el salto de Mara, ¿qué necesitás tener antes?
? ¿Qué necesita animación para arrancar?
* Nada: animo el salto como me guste y después el resto se adapta -> dep_mal_nada
* El personaje con su rig, y saber cuánto dura y hasta dónde llega el salto -> dep_ok
* Que el juego esté terminado, así animo sobre algo que ya funciona -> dep_mal_final

== dep_ok
[acierto dependencias]
[reaccion vera salto]
caro/feliz: Eso. El personaje con su rig te llega de arte. Los números del salto te llegan de diseño.
caro/neutral: Y después alguien necesita lo tuyo: programación, para conectar tu animación al botón. Acá nadie trabaja solo.
[ir cierre3]

== dep_mal_nada
[error dependencias]
caro/neutral: Animás un salto hermoso de dos segundos. Y diseño había decidido que el salto dura medio. Lo tirás y empezás de nuevo.
caro/neutral: Antes de animar necesitás el personaje con su rig, que te llega de arte, y los números del salto, que te llegan de diseño. Y después programación necesita lo tuyo. Acá nadie trabaja solo.
[ir cierre3]

== dep_mal_final
[error dependencias]
caro/neutral: Si esperás al final, programación se pasa tres meses probando con un rectángulo y vos animás todo junto la última semana.
caro/neutral: Para arrancar te alcanza con el personaje y su rig, que te llegan de arte, y los números del salto, que te llegan de diseño. Y después programación necesita lo tuyo. Acá nadie trabaja solo.
[ir cierre3]

== cierre3
tomi/duda: O sea que si uno se atrasa, se atrasan todos.
caro/neutral: Por eso se trabaja con versiones provisorias. Un rectángulo en vez de Mara, un salto sin pulir. Se prueba, se corrige y se vuelve a probar.
caro/neutral: No es una fila. Es una ronda.
vera/feliz: Como lo que nos mostraste en la notebook.
caro/feliz: Exacto. Eso feo que jugaron hoy es como empieza cualquier juego.
: Caro dobla la servilleta y se la da a Vera.
caro/feliz: Nos vemos en tres meses.
[ir acto4]

// ---------------------------------------------------------------
// Acto 4 · Tres meses después
// ---------------------------------------------------------------

== acto4
[titulo Acto 4 · Tres meses después]
[sale vera]
[sale tomi]
[sale caro]
[fondo depto]
[ambiente fuera]
[musica depto]
[ilustracion prueba]
: Tres meses después. El departamento de Vera, un domingo a la tarde. En la notebook corre la primera versión completa: una terraza, un salto, Mara.
[entra vera izq]
[entra tomi centro]
[entra caro der]
caro/feliz: Llegaron. Con un juego que anda, que no es poco.
tomi/neutral: Anda. Pero pasaron cosas.
[ilustracion fuera]
vera/feliz: Primero probalo.
: Caro agarra la notebook. Esta vez no hay rectángulos.
[jugar azotea juego]
caro/feliz: Del muñequito de palitos a esto. Es Mara.
caro/neutral: Y sí, siempre pasan cosas. A ver esa servilleta: repasemos lo que quedó sin cubrir.
[si equipo no_tiene diseño_juego -> f_diseño]
[ir r_arte]

== f_diseño
tomi/duda: Las reglas. Las íbamos a decidir charlando.
[reaccion vera temblor]
vera/frustracion: Tres semanas discutiendo cuánto salta Mara. Animé el salto cuatro veces.
caro/neutral: Sin alguien de diseño, cada uno defiende el juego que tiene en la cabeza.
[ir r_arte]

== r_arte
[si equipo no_tiene arte -> f_arte]
[ir r_produccion]

== f_arte
vera/duda: A Mara la terminé modelando yo. Un mes entero sin animar.
caro/neutral: Y se nota: tiene una carrera y un salto. La caída quedó sin hacer.
[ir r_produccion]

== r_produccion
[si equipo no_tiene producción -> f_produccion]
[ir r_tecnico]

== f_produccion
[reaccion tomi temblor]
tomi/verguenza: Coordinar. Dije que lo hacía yo.
tomi/neutral: El plan estaba en un chat. Dos personas hicieron lo mismo y nadie hizo el menú.
caro/neutral: Eso es producción: que cada uno sepa qué le toca y qué está esperando el de al lado.
[ir r_tecnico]

== r_tecnico
[si equipo no_tiene arte_técnico -> f_tecnico]
[ir r_niveles]

== f_tecnico
vera/duda: Mi animación se veía bien en mi programa. En el juego, la capa de Mara le atravesaba la espalda.
caro/neutral: Perdieron dos semanas en eso. Es el trabajo de arte técnico: que lo que sale de arte funcione adentro del juego.
[ir r_niveles]

== r_niveles
[si equipo no_tiene diseño_niveles -> f_niveles]
[ir r_interfaz]

== f_niveles
tomi/neutral: Las terrazas las pusimos a ojo. El segundo hueco no lo pasa nadie.
caro/neutral: Diseño de niveles. Alguien tiene que medir cada hueco contra lo que salta Mara.
[ir r_interfaz]

== r_interfaz
[si equipo no_tiene interfaz -> f_interfaz]
[ir r_testeo]

== f_interfaz
vera/neutral: Se lo di a mi hermana para que lo probara. Se quedó mirando la pantalla: no sabía qué apretar.
caro/neutral: Nadie pensó la interfaz. Ustedes saben cuál es el botón porque lo hicieron.
[ir r_testeo]

== r_testeo
[si equipo no_tiene testeo -> f_testeo]
[ir r_sonido]

== f_testeo
[reaccion tomi susto]
tomi/panico: Y si apretás saltar dos veces seguidas, Mara atraviesa la terraza y cae para siempre.
caro/risa: Eso lo encontré yo en dos minutos. Nadie se había dedicado a buscarlo.
[ir r_sonido]

== r_sonido
[si equipo no_tiene sonido -> f_sonido]
[ir balance]

== f_sonido
vera/neutral: Y no suena nada. Mara salta en silencio, y no es el silencio lindo de la película.
caro/neutral: Sin sonido el salto pesa la mitad. Se nota más de lo que uno cree.
[ir balance]

== balance
caro/neutral: Dejaron cinco roles afuera y aparecieron cinco problemas. No es mala suerte: es el trabajo que nadie tenía asignado.
caro/feliz: Y aun así llegaron. Ahora lo importante: ayer lo probó gente del estudio.
tomi/der_duda: ¿Y?
caro/neutral: Les gustó. Pero todos dijeron lo mismo: el salto se siente corto. Hay que hacerlo más alto y más largo.
tomi/der_feliz: Bueno, eso es fácil. Es cambiar un número.
? El salto va a ser más alto y más largo. ¿A quién le vuelve trabajo?
* A nadie: se cambia un número y listo -> it_mal_nadie
* Solo a animación: rehago el salto -> it_mal_anim
* A casi todos: cambian las reglas, las terrazas, la animación y la cámara, y hay que probar todo de nuevo -> it_ok

== it_ok
[acierto iteración]
caro/feliz: Eso. Diseño cambia los números. Las terrazas se separan, porque ahora Mara llega más lejos.
caro/neutral: Vera rehace el salto para que dure lo que tiene que durar. La cámara se ajusta para que Mara no se salga de cuadro. Y se prueba todo otra vez.
[ir pelicula_vs]

== it_mal_nadie
[error iteración]
caro/neutral: El número se cambia en un segundo. Pero ahora Mara llega más lejos: las terrazas quedaron cerca y el juego es un paseo.
caro/neutral: Y la animación dura menos que el salto, así que Mara termina la pose en el aire. Un cambio chico le vuelve a casi todos: diseño, niveles, animación, cámara. Y hay que probar todo otra vez.
[ir pelicula_vs]

== it_mal_anim
[error iteración]
caro/neutral: Tu parte, seguro. Pero ahora Mara llega más lejos: hay que separar las terrazas y ajustar la cámara para que no se salga de cuadro.
caro/neutral: Un cambio chico le vuelve a casi todos: diseño, niveles, animación, cámara. Y hay que probar todo otra vez.
[ir pelicula_vs]

== pelicula_vs
vera/duda: En una película esto no pasa. Si el plano está aprobado, está aprobado.
caro/neutral: Porque acá nadie sabe cómo se siente un salto hasta que lo juega. Por eso se cambia tanto, y tan tarde.
? ¿Cuándo conviene descubrir que el salto se siente corto?
* Al final, con todo terminado, así se prueba el juego de verdad -> pr_mal_final
* Lo antes posible, con rectángulos, antes de modelar y animar en serio -> pr_ok
* Da lo mismo: el trabajo de cambiarlo es igual -> pr_mal_igual

== pr_ok
[acierto prototipo]
[reaccion vera asentir]
caro/feliz: Por eso les mostré aquel juego feo de los rectángulos. Se llama prototipo.
caro/neutral: Cambiar un rectángulo sale gratis. Cambiar a Mara terminada sale tres semanas.
[ir cierre4]

== pr_mal_final
[error prototipo]
caro/neutral: Al final es cuando más caro sale: ya hay animación pulida, terrazas modeladas y sonido hecho sobre el salto viejo.
caro/neutral: Por eso se prueba antes, con rectángulos. Se llama prototipo. Cambiar un rectángulo sale gratis; cambiar a Mara terminada sale tres semanas.
[ir cierre4]

== pr_mal_igual
[error prototipo]
caro/neutral: No da lo mismo. Cambiar un rectángulo sale gratis; cambiar a Mara terminada, con su animación y su sonido, sale tres semanas.
caro/neutral: Por eso se prueba antes, con lo mínimo. Se llama prototipo.
[ir cierre4]

== cierre4
tomi/neutral: O sea: hacés algo feo, lo probás, lo cambiás, y recién ahí lo hacés lindo.
caro/feliz: Y lo volvés a probar. Eso es hacer un juego.
[reaccion vera salto]
vera/decidida: Rehago el salto esta semana.
caro/alerta: Esperá a que diseño te pase los números nuevos.
vera/verguenza: ...Aprendo rápido.
[ir epilogo]

// ---------------------------------------------------------------
// Epílogo
// ---------------------------------------------------------------

== epilogo
[titulo Epílogo]
[sale tomi]
: Tomi se fue hace un rato. Caro junta sus cosas. Vera sigue mirando a Mara correr en la notebook.
vera/duda: Caro. Vos estudiaste lo mismo que yo. ¿Cómo terminaste haciendo esto?
caro/neutral: Entré a un estudio a animar cinemáticas, que es lo más parecido a lo que hacíamos en la facu. Después me pasé a animar lo que se juega, y no volví.
caro/feliz: Lo que estudiás sirve en más de un lugar. Depende de qué te guste. A ver.
? ¿Qué es lo que más disfrutás?
* Que un personaje se sienta vivo: el peso, el ritmo, la actitud -> cam_juego
* Contar una escena, con actuación y cámara -> cam_cine
* Armar el esqueleto y los controles para que otros animen -> cam_rig
* Entender por qué algo no funciona y arreglarlo -> cam_tecnico
* Lo que no es personaje: fuego, polvo, golpes, magia -> cam_fx

== cam_juego
[set camino "animación de juego"]
caro/feliz: Entonces lo tuyo es animación de juego: lo que hiciste con Mara. Ciclos, estados, transiciones, y que responda al instante.
[ir otros_caminos]

== cam_cine
[set camino "animación de cinemáticas"]
caro/feliz: Cinemáticas. Son las escenas del juego que se miran en vez de jugarse. Se trabaja casi como en cine: plano por plano, con actuación y cámara.
[ir otros_caminos]

== cam_rig
[set camino "rigging"]
caro/feliz: Rigging. En juegos el esqueleto tiene que ser liviano, porque se calcula en cada cuadro mientras alguien juega. Hacer mucho con pocos huesos es un oficio.
[ir otros_caminos]

== cam_tecnico
[set camino "arte técnico"]
caro/feliz: Arte técnico. El puente entre arte y programación. Es de lo más buscado, y casi nadie sale de la facu sabiendo que existe.
[ir otros_caminos]

== cam_fx
[set camino "efectos visuales"]
caro/feliz: Efectos visuales. El polvo cuando Mara aterriza, la chispa de un golpe. En juegos además le avisan al que juega qué pasó, así que hacen falta en todos lados.
[ir otros_caminos]

== otros_caminos
caro/neutral: Y no es el único camino. Anotá los que faltan.
[rol cinemáticas "Animación de cinemáticas" "Anima las escenas que se miran en vez de jugarse, plano por plano, con actuación y cámara." "Animación de personajes. Es el trabajo más parecido al del cine."]
[rol rigging "Rigging" "Arma el esqueleto y los controles de cada personaje, livianos para que el juego pueda moverlos en cada cuadro." "Rigging. El oficio es el mismo, con límites técnicos más estrictos."]
[rol efectos "Efectos visuales" "Crea lo que no es personaje ni escenario: polvo, fuego, impactos, magia. También le avisa a quien juega qué pasó." "Efectos visuales, pero calculados en el momento y no de antemano."]
vera/neutral: Animación de juego, cinemáticas, rigging, arte técnico, efectos. Cinco lugares.
caro/neutral: Para alguien de animación, sí. Y en todos vale lo que ya sabés: peso, ritmo, actuación. Lo que cambia es otra cosa.
? ¿Qué es lo que más cambia para alguien de animación al pasar del cine a los juegos?
* Nada: se anima igual y otro se ocupa de meterlo en el juego -> sint_mal_nada
* Se deja de animar planos: se animan estados y transiciones que responden a quien juega -> sint_ok
* Que ya no hace falta saber animar, porque el movimiento lo calcula la computadora -> sint_mal_compu

== sint_ok
[acierto animación_en_juegos]
[reaccion vera asentir]
caro/feliz: Eso. En cine vos decidís cuándo pasa cada cosa. Acá lo decide el que juega, y tu animación tiene que estar lista para lo que haga.
[ir despedida]

== sint_mal_nada
[error animación_en_juegos]
caro/neutral: Los principios son los mismos, pero el trabajo no. En cine vos decidís cuándo pasa cada cosa. Acá lo decide el que juega.
caro/neutral: Por eso se deja de animar planos: se animan estados y transiciones que tienen que responderle.
[ir despedida]

== sint_mal_compu
[error animación_en_juegos]
caro/neutral: El programa decide cuándo mostrar cada animación, pero las animaciones las hace una persona.
caro/neutral: Lo que cambia es otra cosa: se deja de animar planos. Se animan estados y transiciones que responden al que juega.
[ir despedida]

== despedida
vera/duda: ¿Y por dónde empiezo?
caro/feliz: Hacé un juego chiquito vos sola. Vas a pasar por todos los roles, mal y rápido. Después vas a saber cuál te gusta y con quién necesitás trabajar.
[reaccion vera salto]
vera/entusiasmo: Una terraza y un salto.
caro/feliz: Una terraza y un salto.
: Eso es lo que vas a hacer en esta materia: una historia en Twine, un juego 2D en Construct y uno 3D en Unity. En cada uno te va a tocar diseñar, integrar arte, programar y probar.
: Ahora ya sabés cómo se llama cada uno de esos trabajos.
[titulo Fin]
[fin]
`;
