import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, } = createEngine()
const canvas = document.querySelector("canvas")
const ctx = canvas.getContext("2d") // ctx = le pinceau

// Un tout petit canvas caché de 1 pixel.
// Il sert seulement à savoir si la souris touche une bulle.
const canvasPixel = document.createElement("canvas")
canvasPixel.width = 1
canvasPixel.height = 1
const ctxPixel = canvasPixel.getContext("2d", { willReadFrequently: true })
const LARGEUR = 680
const HAUTEUR = 430

const canvasLimitesBulles = document.createElement("canvas")
canvasLimitesBulles.width = LARGEUR
canvasLimitesBulles.height = HAUTEUR
const ctxLimitesBulles = canvasLimitesBulles.getContext("2d", { willReadFrequently: true })
const limitesImagesBulles = new WeakMap()

function obtenirLimitesBulle(image) {
  if (limitesImagesBulles.has(image)) {
    return limitesImagesBulles.get(image)
  }
  if (!image.complete || image.naturalWidth === 0) {
    return null
  }

  ctxLimitesBulles.clearRect(0, 0, LARGEUR, HAUTEUR)
  ctxLimitesBulles.drawImage(image, 0, 0, LARGEUR, HAUTEUR)
  const pixels = ctxLimitesBulles.getImageData(0, 0, LARGEUR, HAUTEUR).data
  let gauche = LARGEUR
  let droite = -1

  for (let y = 0; y < HAUTEUR; y++) {
    for (let x = 0; x < LARGEUR; x++) {
      if (pixels[(y * LARGEUR + x) * 4 + 3] > 0) {
        gauche = Math.min(gauche, x)
        droite = Math.max(droite, x)
      }
    }
  }

  const limites = droite < gauche ? null : { gauche, largeur: droite - gauche + 1 }
  limitesImagesBulles.set(image, limites)
  return limites
}

// La taille d'une goutte (dans l'image d'origine)
const LARGEUR_GOUTTE = 16
const HAUTEUR_GOUTTE = 22


// les imges ///////////////////////////////////	

// Petite fonction pour charger une image sans répéter le même code
function creerImage(chemin) {
  const image = new Image()
  image.src = new URL(chemin, import.meta.url).href
  return image
}

const decor = creerImage("./decor.svg")
const bain = creerImage("./bain.svg")
const bouchon = creerImage("./bouchon.svg")
const rebordAvant = creerImage("./rebord_avant.svg")

const tubeNormal = creerImage("./produit_frame1.svg")
const tubePresse = creerImage("./produit_frame2.svg")

const goutte1 = creerImage("./goutte_1.svg")
const goutte2 = creerImage("./goutte_2.svg")

// Les 51 images de l'animation des bulles 
const framesBulles = []
for (let i = 1; i <= 51; i++) {
  const numero = String(i).padStart(2, "0") // 1 devient "01"
  framesBulles.push(creerImage("./anim bulles/frame_" + numero + ".svg"))
}

// Les bulles finales : 64 éclatables, 10 ajoutées sur les côtés, puis 7 fixes.
const bullesFinales = []
for (let i = 1; i <= 64; i++) {
  const numero = String(i).padStart(2, "0")
  bullesFinales.push(creerImage("./bulles posi fin/bulle_" + numero + ".svg"))
}
for (let i = 1; i <= 5; i++) {
  const numero = String(i).padStart(2, "0")
  bullesFinales.push(creerImage("./bulles posi fin/bulle_cote_gauche_" + numero + ".svg"))
  bullesFinales.push(creerImage("./bulles posi fin/bulle_cote_droite_" + numero + ".svg"))
}
for (let i = 65; i <= 71; i++) {
  const numero = String(i).padStart(2, "0")
  bullesFinales.push(creerImage("./bulles posi fin/bulle_" + numero + ".svg"))
}

const imageBulleMarge = bullesFinales[bullesFinales.length - 7]
const bullesMarges = [
  { positionX: 0.03, positionY: 0.05, facteurTaille: 0.13 },
  { positionX: 0.13, positionY: 0.18, facteurTaille: 0.15 },
  { positionX: 0.075, positionY: 0.42, facteurTaille: 0.14 },
  { positionX: 0.055, positionY: 0.67, facteurTaille: 0.13 },
  { positionX: 0.08, positionY: 0.88, facteurTaille: 0.17 },
  { positionX: 0.90, positionY: 0.10, facteurTaille: 0.17 },
  { positionX: 0.965, positionY: 0.27, facteurTaille: 0.16 },
  { positionX: 0.855, positionY: 0.35, facteurTaille: 0.09 },
  { positionX: 0.94, positionY: 0.50, facteurTaille: 0.11 },
  { positionX: 0.97, positionY: 0.72, facteurTaille: 0.13 },
  { positionX: 0.94, positionY: 0.91, facteurTaille: 0.17 },
  { positionX: 0.025, positionY: 0.30, facteurTaille: 0.11 },
  { positionX: 0.08, positionY: 0.77, facteurTaille: 0.11 },
  { positionX: 0.98, positionY: 0.40, facteurTaille: 0.11 },
  { positionX: 0.87, positionY: 0.62, facteurTaille: 0.10 },
].map((bulle) => ({ ...bulle, image: imageBulleMarge, x: 0, y: 0, taille: 0, visible: true }))


// les sons ///////////////////////////////////	

const sonTube = new Audio(new URL("./tube.mp3", import.meta.url).href)
sonTube.volume = 0.25
const sonBulle = new Audio(new URL("./pop.mp3", import.meta.url).href)


//les reglages ///////////////////////////////////	

// --- le fondu blanc ---
let blanc = 1      // 1 = écran tout blanc, 0 = on voit la scène
const sketchDansSequence = window.self !== window.top
let cibleBlanc = sketchDansSequence ? 1 : 0
let enJeu = !sketchDansSequence
let fonduFinalLance = false
let finishEnvoye = false
let dernierTempsAnimation = 0

if (sketchDansSequence) {
  window.addEventListener("message", (event) => {
    if (event.source === window.parent && event.data === "started") {
      cibleBlanc = 0
      enJeu = true
    }
  })
}

// --- le tube ---
let imageTube = tubeNormal
let tubeEnMain = false // false = posé au bord du bain, true = on le tient
let tubeX = 0
let tubeY = 0
let decalageX = 0 // écart entre la souris et le centre du tube
let decalageY = 0

// --- les gouttes et les bulles ---
let goutteVisible = false // true quand une goutte est en train de tomber
let goutteX = 0
let goutteY = 0
let frameBulles = 0      // quelle image de l'animation on montre (0 = aucune)
let bullesFinies = false // true quand l'animation est finie

// Pour chaque bulle finale : true = visible, false = éclatée
const bullesVisibles = []
for (let i = 0; i < bullesFinales.length; i++) {
  bullesVisibles.push(true)
}

// --- taille et position (recalculées à chaque image) ---
let echelleScene = 1 // taille du bain et du tube
let xScene = 0
let yScene = 0
let echelleDecor = 1 // taille du décor (il remplit l'écran)
let echelleBulles = 1
let xBulles = 0
let yBulles = 0
let echelleBullesFinales = 1
let xBullesFinales = 0
let yBullesFinales = 0


// tiaille d el'ecran ///////////////////////////////////

function ajusteLaTaille() {
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight
}


// la soursi ////////////////////////////////////

function clic(e) {
  if (!enJeu || fonduFinalLance) return

  // Zone où on peut cliquer sur le tube : 40 à gauche/droite et 58 en haut/bas de son centre
  const demiLargeurDuTube = 40
  const demiHauteurDuTube = 58

  // Les bulles sont prêtes : on éclate des bulles, et c'est tout
  if (bullesFinies === true) {
    eclaterBulles(e)
    return
  }

  // Est-ce qu'on a cliqué sur le tube ?
  const ecartX = Math.abs(e.clientX - tubeX)
  const ecartY = Math.abs(e.clientY - tubeY)
  if (ecartX > demiLargeurDuTube * echelleScene || ecartY > demiHauteurDuTube * echelleScene) {
    return // à côté du tube : rien ne se passe
  }

  if (tubeEnMain === false) {
    // Premier clic sur le tube : on le prend en main
    tubeEnMain = true
    decalageX = tubeX - e.clientX
    decalageY = tubeY - e.clientY
  } else {
    // Le tube est déjà en main : on appuie dessus
    presserLeTube()
  }
}

function bougeSouris(e) {
  // Si le tube est en main, il suit la souris
  if (tubeEnMain === true) {
    tubeX = e.clientX + decalageX
    tubeY = e.clientY + decalageY
  }
}


// les gouttes ///////////////////////////////////

function presserLeTube() {
  const dureeTubePresse = 200 // temps (en ms) pendant lequel le tube reste écrasé
  const decalageGoutteX = 40
  const decalageGoutteY = 37  

  //  on attend qu'une goutte  ait fini
  if (goutteVisible === true) {
    return
  }

  imageTube = tubePresse
  sonTube.currentTime = 0
  sonTube.play()

  // Anim tube et redressemnt et goutte 
  setTimeout(function () {
    imageTube = tubeNormal

    goutteX = tubeX - decalageGoutteX * echelleScene
    goutteY = tubeY + decalageGoutteY * echelleScene
    goutteVisible = true
  }, dureeTubePresse)
}


// les bulles éclater  ///////////////////////////////////

// Est-ce que le pixel (x, y) de la bulle numéro "i" est visible ?
function toucheLaBulle(i, x, y) {
  return toucheImage(bullesFinales[i], x, y)
}

function toucheImage(image, x, y) {
  ctxPixel.clearRect(0, 0, 1, 1)
  // on copie UN seul pixel de la bulle dans le mini canvas
  ctxPixel.drawImage(image, x, y, 1, 1, 0, 0, 1, 1)
  // le 4ème nombre d'un pixel = sa transparence (0 = transparent)
  const transparence = ctxPixel.getImageData(0, 0, 1, 1).data[3]
  return transparence > 0
}

function eclaterBulles(e) {
  const nombreBullesQuiEclatent = 74
  const sourceBulleMarge = { x: 253, y: 136, taille: 56 }
  const delaiAvantFondu = 3000       // attente (en ms) après la dernière bulle éclatée
  let bulleEclatee = false           // est-ce qu'on a éclaté une bulle avec ce clic ?

  for (let i = bullesMarges.length - 1; i >= 0; i--) {
    const bulle = bullesMarges[i]
    const gauche = bulle.x - bulle.taille / 2
    const haut = bulle.y - bulle.taille / 2
    if (
      bulle.visible &&
      e.clientX >= gauche &&
      e.clientX <= gauche + bulle.taille &&
      e.clientY >= haut &&
      e.clientY <= haut + bulle.taille
    ) {
      const xSource = sourceBulleMarge.x + (e.clientX - gauche) / bulle.taille * sourceBulleMarge.taille
      const ySource = sourceBulleMarge.y + (e.clientY - haut) / bulle.taille * sourceBulleMarge.taille
      if (toucheImage(bulle.image, xSource, ySource)) {
        sonBulle.currentTime = 0
        sonBulle.play()
        bulle.visible = false
        bulleEclatee = true
      }
    }
  }

  // Où est la souris dans l'image d'origine (680 x 430) ?
  const xImage = Math.floor((e.clientX - xBullesFinales) / echelleBullesFinales)
  const yImage = Math.floor((e.clientY - yBullesFinales) / echelleBullesFinales)

  if (xImage >= 0 && xImage < LARGEUR && yImage >= 0 && yImage < HAUTEUR) {
    // On regarde chaque bulle
    for (let i = 0; i < bullesFinales.length; i++) {
      if (bullesVisibles[i] === true && toucheLaBulle(i, xImage, yImage)) {
        sonBulle.currentTime = 0
        sonBulle.play()

        // Seules les premières bulles s'éclatent, les dernières sont fixes
        if (i < nombreBullesQuiEclatent) {
          bullesVisibles[i] = false
          bulleEclatee = true
        }
      }
    }
  }

  // On a éclaté une bulle : on regarde combien il en reste
  if (bulleEclatee === true) {
    let reste = 0
    for (let i = 0; i < nombreBullesQuiEclatent; i++) {
      if (bullesVisibles[i] === true) {
        reste = reste + 1
      }
    }
    for (const bulle of bullesMarges) {
      if (bulle.visible) {
        reste = reste + 1
      }
    }

    // Plus aucune bulle : fondu vers le blanc après quelques secondes
    if (reste === 0 && !fonduFinalLance) {
      setTimeout(function () {
        fonduFinalLance = true
        cibleBlanc = 1
      }, delaiAvantFondu)
    }
  }
}


// Animation ///////////////////////////////////

// ÉTAPE 1 : la goutte tombe
function faireTomberLaGoutte() {
  const vitesseDeChute = 3     // de combien de pixels la goutte descend à chaque image
  const bordGaucheDuBain = 115 // si la goutte est entre ces deux bords...
  const bordDroitDuBain = 565
  const hauteurDeLEau = 239    // ...et plus bas que cette hauteur elel est dans le bain
  const bullesParGoutte = 5    // de combien d'images l'animation avance à chaque goutte
  const derniereFrame = 50     // la dernière image de l'animation (il y en a 51 : de 0 à 50)

  if (goutteVisible === true) {
    // La goutte descend
    goutteY = goutteY + vitesseDeChute * echelleScene

    // Est-ce qu'elle vient de tomber dans l'eau ?
    const dansLeBain =
      goutteX > xScene + bordGaucheDuBain * echelleScene &&
      goutteX < xScene + bordDroitDuBain * echelleScene &&
      goutteY > yScene + hauteurDeLEau * echelleScene

    // Est-ce qu'elle est sortie de l'écran par le bas ?
    const sortieDeEcran = goutteY > canvas.height + HAUTEUR_GOUTTE * echelleScene

    if (dansLeBain === true) {
      // Elle disparaît et les bulles avancent de quelques images (sans dépasser la dernière)
      goutteVisible = false
      frameBulles = frameBulles + bullesParGoutte
      if (frameBulles > derniereFrame) {
        frameBulles = derniereFrame
      }
    } else if (sortieDeEcran === true) {
      // Elle a raté le bain elle disparaît
      goutteVisible = false
    }
  }

  // L'animation est finie : le tube retourne à sa place, on peut éclater les bulles
  if (frameBulles === derniereFrame && bullesFinies === false) {
    bullesFinies = true
    imageTube = tubeNormal
    tubeEnMain = false
  }
}

// ÉTAPE 2 : on calcule où est chaque chose
function calculerLesPositions() {
  const tubePoseX = 595              // où le tube est posé (dans l'image d'origine)
  const tubePoseY = 359
  const frameGrosse = 30             
  const premiereFrameCentree = 35    
  const sortieBullesBain = 218       
  const sortieBullesImage = 228      
  const remonteeDuBain = 10          
  const agrandissementBulles = 1.1   

  // Le décor et les bulles REMPLISSENT l'écran (on prend la plus grande échelle).
  // Le bain et le tube TIENNENT dans l'écran (on prend la plus petite).
  echelleDecor = Math.max(canvas.width / LARGEUR, canvas.height / HAUTEUR)
  echelleScene = Math.min(canvas.width / LARGEUR, canvas.height / HAUTEUR)

  // Le bain est centré (un peu remonté)
  xScene = (canvas.width - LARGEUR * echelleScene) / 2
  yScene = (canvas.height - HAUTEUR * echelleScene) / 2 - remonteeDuBain * echelleScene
  if (yScene < 0) {
    yScene = 0
  }

  // Le tube posé au bord du bain
  if (tubeEnMain === false) {
    tubeX = xScene + tubePoseX * echelleScene
    tubeY = yScene + tubePoseY * echelleScene
  }

  // Les quatre premiers clics gardent le cadrage d'origine; les suivants remplissent l'écran.
  const frameColleeAuxBords = frameBulles >= 25 && frameBulles < 50
  const limitesFrame = frameColleeAuxBords ? obtenirLimitesBulle(framesBulles[frameBulles]) : null
  if (limitesFrame !== null) {
    echelleBulles = canvas.width / limitesFrame.largeur
    xBulles = canvas.width / 2 - (limitesFrame.gauche + limitesFrame.largeur / 2) * echelleBulles
  } else {
    echelleBulles = echelleScene
    if (frameBulles === frameGrosse) {
      echelleBulles = echelleScene * agrandissementBulles
    }
    xBulles = (canvas.width - LARGEUR * echelleBulles) / 2
  }
  const margeBullesFinales = Math.min(canvas.width, canvas.height) * 0.02
  echelleBullesFinales = Math.min(
    echelleScene,
    (canvas.width - margeBullesFinales * 2) / LARGEUR,
    (canvas.height - margeBullesFinales * 2) / HAUTEUR
  )
  xBullesFinales = (canvas.width - LARGEUR * echelleBullesFinales) / 2
  yBullesFinales = (canvas.height - HAUTEUR * echelleBullesFinales) / 2
  for (const bulle of bullesMarges) {
    bulle.x = canvas.width * bulle.positionX
    bulle.y = canvas.height * bulle.positionY
    bulle.taille = Math.min(canvas.width, canvas.height) * bulle.facteurTaille
  }

  if (frameBulles >= premiereFrameCentree) {
    // à la fin de l'animation, les bulles sont au milieu de l'écran
    yBulles = (canvas.height - HAUTEUR * echelleBulles) / 2
  } else {
    // au début, elles sortent du bord du bain
    yBulles = yScene + sortieBullesBain * echelleScene - sortieBullesImage * echelleBulles
  }
}

// Dessine une image de la scène (même taille que le bain)
function dessinerImageScene(image) {
  ctx.drawImage(image, xScene, yScene, LARGEUR * echelleScene, HAUTEUR * echelleScene)
}

// ÉTAPE 3 : on dessine (ce qui est dessiné en dernier est AU-DESSUS)
function dessiner(facteur) {
  const angleDuTube = -146    // l'angle du tube quand on le tient (en degrés)
  const decalagePetiteGoutteX = 2  // la petite goutte est 2 pixels à droite de la grosse...
  const decalagePetiteGoutteY = 35 // ...et 35 pixels plus haut

  // Fond blanc
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Le décor (remplit tout l'écran)
  const xDecor = (canvas.width - LARGEUR * echelleDecor) / 2
  const yDecor = (canvas.height - HAUTEUR * echelleDecor) / 2
  ctx.drawImage(decor, xDecor, yDecor, LARGEUR * echelleDecor, HAUTEUR * echelleDecor)

  // Le bain et le bouchon
  dessinerImageScene(bain)
  dessinerImageScene(bouchon)

  // Le tube posé
  if (tubeEnMain === false) {
    dessinerImageScene(imageTube)
  }

  // La goutte 
  if (goutteVisible === true) {
    const largeurGoutte = LARGEUR_GOUTTE * echelleScene
    const hauteurGoutte = HAUTEUR_GOUTTE * echelleScene

    // La grosse goutte 
    ctx.drawImage(
      goutte1,
      goutteX - largeurGoutte / 2, goutteY - hauteurGoutte / 2,
      largeurGoutte, hauteurGoutte
    )

    // La petite goutte, juste au-dessus
    ctx.drawImage(
      goutte2,
      goutteX + decalagePetiteGoutteX * echelleScene - largeurGoutte / 2,
      goutteY - decalagePetiteGoutteY * echelleScene - hauteurGoutte / 2,
      largeurGoutte, hauteurGoutte
    )
  }

  // Le rebord avant du bain
  dessinerImageScene(rebordAvant)

  // Le tube en main 
  if (tubeEnMain === true) {
    ctx.save()                              // on sauvegarde le pinceau
    ctx.translate(tubeX, tubeY)             // on se place sur le tube
    ctx.rotate(angleDuTube * Math.PI / 180) // on le penche 
    ctx.drawImage(
      imageTube,
      560, 304, 70, 110, 
      -35 * echelleScene, -55 * echelleScene, 70 * echelleScene, 110 * echelleScene 
    )
    ctx.restore()                           
  }

  // Les bulles, tout au-dessus
  if (bullesFinies === true) {
    // Animation finie : on dessine les bulles 
    for (let i = 0; i < bullesFinales.length; i++) {
      if (bullesVisibles[i] === true) {
        ctx.drawImage(
          bullesFinales[i],
          xBullesFinales,
          yBullesFinales,
          LARGEUR * echelleBullesFinales,
          HAUTEUR * echelleBullesFinales
        )
      }
    }
    for (const bulle of bullesMarges) {
      if (bulle.visible) {
        const sourceBulleMarge = 56
        ctx.drawImage(
          bulle.image,
          253, 136, sourceBulleMarge, sourceBulleMarge,
          bulle.x - bulle.taille / 2,
          bulle.y - bulle.taille / 2,
          bulle.taille,
          bulle.taille
        )
      }
    }
  } else if (frameBulles > 0) {
    // Sinon : l'image actuelle de l'animation
    ctx.drawImage(framesBulles[frameBulles], xBulles, yBulles, LARGEUR * echelleBulles, HAUTEUR * echelleBulles)
  }

  // Le fondu blanc 
  const vitesseParImage = cibleBlanc === 0 ? 0.065 : 0.095
  const vitesseDuFondu = 1 - Math.pow(1 - vitesseParImage, facteur)
  blanc += (cibleBlanc - blanc) * vitesseDuFondu
  const fonduTermine = fonduFinalLance && blanc >= 0.99
  if (fonduTermine) blanc = 1

  // On dessine le voile blanc par-dessus tout (globalAlpha = sa transparence)
  ctx.globalAlpha = blanc
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.globalAlpha = 1

  if (fonduTermine && !finishEnvoye) {
    finishEnvoye = true
    finish()
  }
}

// Les 3 étapes, répétées à chaque image
function animation(temps) {
  if (finishEnvoye) return
  requestAnimationFrame(animation) // on programme déjà l'image suivante

  const facteur = dernierTempsAnimation === 0
    ? 1
    : Math.min(Math.max((temps - dernierTempsAnimation) / 1000 * 60, 0), 6)
  dernierTempsAnimation = temps

  faireTomberLaGoutte()
  calculerLesPositions()
  dessiner(facteur)
}

// wooooo ///////////////////////////////////////////	

window.addEventListener("resize", ajusteLaTaille)
canvas.addEventListener("pointerdown", clic)
window.addEventListener("pointermove", bougeSouris)

ajusteLaTaille()
requestAnimationFrame(animation)