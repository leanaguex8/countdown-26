// le canvas ///////////////////////////////////

const c = document.getElementById("c")
const g = c.getContext("2d") // g = le pinceau

// le fondu ///////////////////////////////////

const vitesseDuFondu = 0.05 
let blanc = 1   
let versBlanc = 1 


// la taille de l'écran ///////////////////////////////////

function ajusteLaTaille() {
  c.width = c.clientWidth * devicePixelRatio
  c.height = c.clientHeight * devicePixelRatio
  echelle = Math.min(c.width / 530, c.height / 850)
}

// reglages 

let echelle = 1       // le zoom (s'adapte à l'écran)
let enJeu = false     // false = écran blanc qui attend un clic
let dernierY = null   // où était le doigt ou la souris (null = on ne tire pas)
let dernierTemps = 0  // pour que ça aille à la même vitesse sur tous les écrans
let minuteurMolette   // minuteur qui débloque après la molette

// les images ///////////////////////////////////

const carreaux = new Image()
let motifCarreaux
carreaux.src = new URL("./assets/carreaux.svg", document.baseURI).href // le fond du décor

const support = new Image()
support.src = new URL("./assets/support.svg", document.baseURI).href // la tige qui tient le rouleau

const barre = new Image()
barre.src = new URL("./assets/barre.svg", document.baseURI).href // la barre du haut qui cache le haut du rouleau

const carton = new Image()
carton.src = new URL("./assets/carton.svg", document.baseURI).href // le tube en carton quand le rouleau est fini

const rouleau = new Image()
rouleau.src = new URL("./assets/rouleau.svg", document.baseURI).href // le rouleau quand il est plein 

const trou = new Image()
trou.src = new URL("./assets/trou.svg", document.baseURI).href // le trou du rouleau quand il est vide

const feuille = new Image()
feuille.src = new URL("./assets/feuille.svg", document.baseURI).href // une feuille de papier toilette

const feuille3 = new Image()
feuille3.src = new URL("./assets/feuille3.svg", document.baseURI).href // la feuille avec le "3" qui est sur la dernière feuille du rouleau

// les sons
const sonPapier = new Audio(new URL("./assets/toilettepaper.mp3", document.baseURI).href)
const sonRip = new Audio(new URL("./assets/rip.mp3", document.baseURI).href)


// le papier ///////////////////////////////////

const LONGUEUR = 6000 
const FEUILLE = 280   // hauteur d'une feuille
const CHUTE = 3000    // distance de chute quand le rouleau est fini


let tire = 0          // combien de papier est sorti
let vitesse = 0       // vitesse de chute (quand le rouleau est fini)
let bloque = false    // true quand on est arrêté sur la feuille avec le "3"
let sonPapierJoue = false // true = le son a déjà démarré pendant ce tirage
let sonRipJoue = false
let attenteFondu = false


// le rouleau ///////////////////////////////////


const CY = 445        // hauteur du centre du rouleau
const R_PLEIN = 145   // rayon du rouleau neuf
const R_TUBE = 75     // rayon du tube en carton (rouleau fini)


// dessiner une image ///////////////////////////////////

// empiler l'images comme du calques 
function colle(image) {
  g.drawImage(image, 0, 0, 600, 850)
}

function dessine() {

  // avancement : 0 = rouleau plein, 1 = plus de papier
  const avancement = Math.min(tire / LONGUEUR, 1)

  // rayon actuel du rouleau (il rétrécit quand on tire)
  const R = Math.sqrt(R_TUBE ** 2 + (1 - avancement) * (R_PLEIN ** 2 - R_TUBE ** 2))

  // papier sorti APRÈS la fin du rouleau
  const bout = Math.max(0, tire - LONGUEUR)

  // taille de l'écran, comptée comme dans le dessin
  const largeurEcran = c.width / echelle
  const hauteurEcran = c.height / echelle

  // où est le haut du papier (il se décolle du rouleau, puis il tombe)
  const arc = R * Math.PI / 2
  let yHaut = 0
  if (bout < arc) {
    yHaut = CY - R * Math.cos(bout / R)
  } else {
    yHaut = CY + bout - arc
  }

  // où commence une feuille (les feuilles défilent en même temps que le papier)
  let yFeuille = 0
  if (bout > 0) {
    yFeuille = yHaut
  } else {
    yFeuille = CY - R + (tire - LONGUEUR)
  }

  // ----- on efface petti a petit les calques  -----
g.setTransform(1, 0, 0, 1, 0, 0)               // on remet le pinceau à zéro
g.clearRect(0, 0, c.width, c.height)           // on efface tout
g.translate((c.width - 600 * echelle) / 2, 0)  // on centre
g.scale(echelle, echelle)                      // on zoome

  // les mêmes carreaux répétés sur l'écran
  const gauche = -(largeurEcran - 600) / 2
  g.fillStyle = motifCarreaux
  g.fillRect(gauche, 0, largeurEcran, hauteurEcran)

  // on décale tout sauf les carreaux
  g.translate(10, 0)

  //la tige 
  colle(support)

  // rouleau 
  if (bout > 0) {
    colle(carton)
  } else {
    // le rouleau on l'écrase vers le centre pour le faire rétrécir
    g.save()
    g.translate(0, CY)
    g.scale(1, R / R_PLEIN)
    g.translate(0, -CY)
    colle(rouleau)
    g.restore()
    colle(trou)
  }

  // la barre du haut
  colle(barre)

  //  le papier 
  // des feuilles les unes sous les autres, la dernière a le "3"
  g.save()
  g.beginPath()
  g.rect(0, yHaut, 600, 2000)
  g.clip() // on ne montre que ce qui est sous le haut du papier

  let k = Math.floor((yHaut - yFeuille) / FEUILLE)
  while (yFeuille + k * FEUILLE < hauteurEcran) {
    let image = feuille
    if (k === 0) image = feuille3
    g.drawImage(image, 145, yFeuille + k * FEUILLE, 310, FEUILLE)
    k = k + 1
  }
  g.restore()
}


// les contrôles ///////////////////////////////////

// fait sortir "d" de papier en plus
function deroule(d) {
  if (d <= 0) return
  if (bloque === true) return

  if (tire < LONGUEUR && sonPapierJoue === false) {
    const nouveauSon = sonPapier.cloneNode()
    nouveauSon.play()
    sonPapierJoue = true
  }

  const avant = tire
  tire = Math.min(tire + d, LONGUEUR + CHUTE)

  // on arrive au bout du rouleau : on s'arrête sur la feuille avec le "3"
  if (avant < LONGUEUR && tire >= LONGUEUR) {
    tire = LONGUEUR
    bloque = true
  }
}

function remetAZero() {
  tire = 0
  vitesse = 0
  bloque = false
  dernierY = null
  sonPapierJoue = false
  sonRipJoue = false
  attenteFondu = false
}

// clic ou doigt posé
function clic(e) {
  // premier clic : on lance le jeu et le fondu vers le décor
  if (enJeu === false) {
    enJeu = true
    remetAZero()
    versBlanc = 0
    return
  }
  dernierY = e.clientY
  bloque = false
  c.setPointerCapture(e.pointerId)
}

// souris on tire le papier
function bougeSouris(e) {
  if (dernierY === null) return

  deroule((e.clientY - dernierY) * devicePixelRatio / echelle)
  dernierY = e.clientY
}

// on lâche
function lache() {
  dernierY = null
  sonPapierJoue = false
}

// molette
function molette(e) {
  e.preventDefault()
  if (enJeu === false) return

  deroule(e.deltaY)

  // 300 ms sans molette : on débloque
  clearTimeout(minuteurMolette)
  minuteurMolette = setTimeout(function () {
    bloque = false
    sonPapierJoue = false
  }, 300)
}

// l'animation ///////////////////////////////////

function animation(temps) {
  requestAnimationFrame(animation) // on programme déjà l'image suivante

  // pour que tout aille à la même vitesse sur tous les écrans
  const pasTemps = Math.min((temps - dernierTemps) / 1000, 0.1) * 60
  dernierTemps = temps

  // le rouleau est fini : le papier tombe tout seul, de plus en plus vite (gravité)
  if (enJeu === true && tire > LONGUEUR && tire < LONGUEUR + CHUTE) {
    vitesse = vitesse + 1.2 * pasTemps
    deroule(vitesse * pasTemps)
  }

  dessine()

  // quand tout le papier est tombé hors de l'écran, fondu vers le blanc
  const bout = tire - LONGUEUR
  if (bout > 0 && sonRipJoue === false) {
    sonRip.currentTime = 0
    sonRip.play()
    sonRipJoue = true
  }

  const hautDuBout = CY + bout - R_TUBE * Math.PI / 2
  const horsEcran = hautDuBout > c.height / echelle + 20

  if (enJeu === true && versBlanc === 0) {
    if (bout > 0 && (horsEcran || tire >= LONGUEUR + CHUTE)) {
      if (attenteFondu === false) {
        attenteFondu = true
        setTimeout(function () { versBlanc = 1 }, 4000)
      }
    }
  }

  // le fondu blanc 
  blanc = blanc + (versBlanc - blanc) * vitesseDuFondu
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalAlpha = blanc
  g.fillStyle = "white"
  g.fillRect(0, 0, c.width, c.height)
  g.globalAlpha = 1
}

window.addEventListener("resize", ajusteLaTaille)
c.addEventListener("pointerdown", clic)
c.addEventListener("pointermove", bougeSouris)
c.addEventListener("pointerup", lache)
c.addEventListener("pointercancel", lache)
c.addEventListener("wheel", molette, { passive: false })

await carreaux.decode()
motifCarreaux = g.createPattern(carreaux, "repeat")
motifCarreaux.setTransform(new DOMMatrix().scale(0.25))

ajusteLaTaille()
requestAnimationFrame(animation)