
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

// Les 71 bulles finales 
const bullesFinales = []
for (let i = 1; i <= 71; i++) {
  const numero = String(i).padStart(2, "0")
  bullesFinales.push(creerImage("./bulles posi fin/bulle_" + numero + ".svg"))
}


// les sons ///////////////////////////////////	

const sonTube = new Audio(new URL("./tube.mp3", import.meta.url).href)
const sonBulle = new Audio(new URL("./pop.mp3", import.meta.url).href)


//les reglages ///////////////////////////////////	

// --- le fondu blanc ---
let blanc = 1      // 1 = écran tout blanc, 0 = on voit la scène
let cibleBlanc = 1 // vers quoi on va : 1 = vers le blanc, 0 = vers la scène
let enJeu = false  // false = on attend le tout premier clic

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


// tiaille d el'ecran ///////////////////////////////////

function ajusteLaTaille() {
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight
}


// la soursi ////////////////////////////////////

function clic(e) {
  // Zone où on peut cliquer sur le tube : 40 à gauche/droite et 58 en haut/bas de son centre
  const demiLargeurDuTube = 40
  const demiHauteurDuTube = 58

  // Tout premier clic : on lance le fondu vers la scène
  if (enJeu === false) {
    enJeu = true
    cibleBlanc = 0
    return
  }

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
  const decalageGoutteX = 25  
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
  ctxPixel.clearRect(0, 0, 1, 1)
  // on copie UN seul pixel de la bulle dans le mini canvas
  ctxPixel.drawImage(bullesFinales[i], x, y, 1, 1, 0, 0, 1, 1)
  // le 4ème nombre d'un pixel = sa transparence (0 = transparent)
  const transparence = ctxPixel.getImageData(0, 0, 1, 1).data[3]
  return transparence > 0
}

function eclaterBulles(e) {
  const nombreBullesQuiEclatent = 64 // les 64 premières bulles s'éclatent, les 7 dernières sont fixes
  const delaiAvantFondu = 3000       // attente (en ms) après la dernière bulle éclatée
  let bulleEclatee = false           // est-ce qu'on a éclaté une bulle avec ce clic ?

  // Les bulles qu'on n'arrive pas à éclater (cachées, hors de l'écran...) :
  // le fondu final n'a pas besoin d'elles. Écris leurs numéros ici, séparés par des virgules.
  // Attention : le numéro 0 est la bulle "bulle_01.svg", le 1 est "bulle_02.svg", etc.
  const bullesAIgnorer = [17, 20]

  // Où est la souris dans l'image d'origine (680 x 430) ?
  const xImage = Math.floor((e.clientX - xBulles) / echelleBulles)
  const yImage = Math.floor((e.clientY - yBulles) / echelleBulles)

  // En dehors de l'image : aucune bulle
  if (xImage < 0 || xImage >= LARGEUR || yImage < 0 || yImage >= HAUTEUR) {
    return
  }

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

  // On a éclaté une bulle : on regarde combien il en reste
  if (bulleEclatee === true) {
    let reste = 0
    for (let i = 0; i < nombreBullesQuiEclatent; i++) {
      // on compte la bulle si elle est encore là ET qu'elle n'est pas dans la liste à ignorer
      if (bullesVisibles[i] === true && bullesAIgnorer.includes(i) === false) {
        reste = reste + 1
      }
    }

    // Plus aucune bulle : fondu vers le blanc après quelques secondes
    if (reste === 0) {
      setTimeout(function () { cibleBlanc = 1 }, delaiAvantFondu)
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

  // Les bulles : un peu plus grosses sur une seule image de l'animation
  echelleBulles = echelleDecor
  if (frameBulles === frameGrosse) {
    echelleBulles = echelleDecor * agrandissementBulles
  }
  xBulles = (canvas.width - LARGEUR * echelleBulles) / 2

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
function dessiner() {
  const angleDuTube = -146    // l'angle du tube quand on le tient (en degrés)
  const vitesseDuFondu = 0.02 // de combien le blanc change à chaque image (0.02 = environ 1 seconde)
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
        ctx.drawImage(bullesFinales[i], xBulles, yBulles, LARGEUR * echelleBulles, HAUTEUR * echelleBulles)
      }
    }
  } else if (frameBulles > 0) {
    // Sinon : l'image actuelle de l'animation
    ctx.drawImage(framesBulles[frameBulles], xBulles, yBulles, LARGEUR * echelleBulles, HAUTEUR * echelleBulles)
  }

  // Le fondu blanc 
  if (blanc < cibleBlanc) {
    blanc = blanc + vitesseDuFondu
    if (blanc > cibleBlanc) {
      blanc = cibleBlanc 
    }
  } else if (blanc > cibleBlanc) {
    blanc = blanc - vitesseDuFondu
    if (blanc < cibleBlanc) {
      blanc = cibleBlanc 
    }
  }

  // On dessine le voile blanc par-dessus tout (globalAlpha = sa transparence)
  ctx.globalAlpha = blanc
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.globalAlpha = 1
}

// Les 3 étapes, répétées à chaque image
function animation() {
  requestAnimationFrame(animation) // on programme déjà l'image suivante

  faireTomberLaGoutte()
  calculerLesPositions()
  dessiner()
}

// wooooo ///////////////////////////////////////////	

window.addEventListener("resize", ajusteLaTaille)
canvas.addEventListener("pointerdown", clic)
window.addEventListener("pointermove", bougeSouris)

ajusteLaTaille()
animation()