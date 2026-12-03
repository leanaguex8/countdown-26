// le canvas ///////////////////////////////////

const canvas = document.querySelector("canvas")
const ctx = canvas.getContext("2d")

// 2ème canvas : le calque de la trace
const calque = document.createElement("canvas")
const cctx = calque.getContext("2d")

// 3ème canvas : la mousse sur la trace
const mousse = document.createElement("canvas")
const mctx = mousse.getContext("2d")

// la netteté
const ratio = window.devicePixelRatio || 1
let largeurEcran = window.innerWidth
let hauteurEcran = window.innerHeight

// les images ///////////////////////////////////

// Une seule image fixe du savon : plus de changement de dessin
const savonImage = new Image()
savonImage.src = new URL("./savon_wiggle_1.svg", import.meta.url).href

const carreaux = new Image()
carreaux.src = new URL("../sample-léana-3/assets/carreaux.svg", import.meta.url).href

let motifCarreaux = null

// les réglages ///////////////////////////////////

const tailleDuSavon = 0.22
const forceDeGlisse = 50
const frottement = 0.990
const angleMini = 1.2
const vitesseDeSortie = forceDeGlisse * 2   // 2 fois plus vite
const clicsPourDisparaitre = 5

// sur les bords : 3 rebonds + 3 sorties, dans un ordre random
const nombreDeRebonds = 0
const nombreDeSorties = 4

// le temps passé hors de l'écran (1500 millisecondes = 1,5 seconde)
const tempsDehors = 1500

const couleurTrace = "#c6e7f7"
const opaciteTrace = 0.35

// Bulles uniquement sur la trace
const nombreDeBulles = 0.8

const usureParClic = 0.98
const forceDeRotation = 0.004
const forceEcrasement = 0.4

// ce qui change ///////////////////////////////////

let savonX = window.innerWidth / 2
let savonY = window.innerHeight / 2

let vitesseX = 0
let vitesseY = 0

let nombreDeClics = 0
let opacite = 1

let historique = []
let dernierAngle = null

let echelle = 1
let rotation = 0
let sensRotation = 1

let ecrasX = 1
let ecrasY = 1

let ressortX = 0
let ressortY = 0

// le tirage au sort des bords
let programme = []
let dehors = false      // true quand le savon est en train de sortir / revenir

// la pause hors de l'écran
let finPause = 0        // 0 = pas de pause en cours
let retourX = 0
let retourY = 0

// le contour visible du dessin
let contour = []

// la taille du savon

function largeurSavon() {
  return Math.max(largeurEcran * tailleDuSavon, 160) * echelle
}

function hauteurSavon() {
  return largeurSavon() * 980 / 1230
}

// on cherche où le savon est vraiment dessiné dans l'image

function trouveContour() {

  const test = document.createElement("canvas")
  test.width = 246
  test.height = 196

  const tctx = test.getContext("2d")
  tctx.drawImage(savonImage, 0, 0, test.width, test.height)

  const pixels = tctx.getImageData(0, 0, test.width, test.height).data

  // pour chaque ligne : le premier et le dernier pixel visible
  for (let y = 0; y < test.height; y++) {

    let premier = null
    let dernier = null

    for (let x = 0; x < test.width; x++) {
      if (pixels[(y * test.width + x) * 4 + 3] > 20) {
        if (premier === null) premier = x
        dernier = x
      }
    }

    if (premier !== null) {
      for (const py of [y, y + 1]) {
        contour.push({ x: premier / test.width - 0.5, y: py / test.height - 0.5 })
        contour.push({ x: (dernier + 1) / test.width - 0.5, y: py / test.height - 0.5 })
      }
    }
  }
}

// la distance entre le centre et chaque bord du dessin (tourné et écrasé)

function bordsSavon(l, h) {

  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)

  let minX = 0
  let maxX = 0
  let minY = 0
  let maxY = 0

  for (const p of contour) {

    const x = (p.x * l * cos - p.y * h * sin) * ecrasX
    const y = (p.x * l * sin + p.y * h * cos) * ecrasY

    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  }

  return { gauche: -minX, droite: maxX, haut: -minY, bas: maxY }
}

// un petit nombre au hasard

function tremble(n) {
  return (Math.random() - 0.5) * 2 * n
}

// tire au sort : "rebond" ou "sortie" (3 de chaque, dans un ordre random)

function prochainEvenement() {

  if (programme.length === 0) {

    for (let i = 0; i < nombreDeRebonds; i++) programme.push("rebond")
    for (let i = 0; i < nombreDeSorties; i++) programme.push("sortie")

    // on mélange
    for (let i = programme.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[programme[i], programme[j]] = [programme[j], programme[i]]
    }
  }

  return programme.pop()
}

// le clic ///////////////////////////////////

function clic(e) {

  if (nombreDeClics >= clicsPourDisparaitre) return

  // est-ce qu'on a cliqué sur le savon ?
  const dx = savonX - e.clientX
  const dy = savonY - e.clientY

  if (
    Math.abs(dx) > Math.max(largeurSavon() / 2, 40) ||
    Math.abs(dy) > Math.max(hauteurSavon() / 2, 40)
  ) return

  nombreDeClics = nombreDeClics + 1

  sensRotation = Math.random() < 0.5 ? -1 : 1

  // dernier clic : il traverse l'écran tout droit
  if (nombreDeClics === clicsPourDisparaitre) {

    // il reprend sa forme normale
    ecrasX = 1
    ecrasY = 1
    ressortX = 0
    ressortY = 0

    vitesseY = 0

    vitesseX =
      (savonX > largeurEcran / 2 ? -1 : 1) *
      vitesseDeSortie

    return
  }

  // une direction au hasard
  let angle = Math.random() * Math.PI * 2

  while (
    dernierAngle !== null &&
    ecartAngle(angle, dernierAngle) < angleMini
  ) {
    angle = Math.random() * Math.PI * 2
  }

  dernierAngle = angle

  vitesseX = Math.cos(angle) * forceDeGlisse
  vitesseY = Math.sin(angle) * forceDeGlisse

  // s'il attendait dehors, on annule la pause
  finPause = 0
}

// un point du chemin

function pointDerriere(recul) {

  let parcouru = 0

  for (let i = historique.length - 1; i > 0; i--) {

    parcouru += Math.hypot(
      historique[i].x - historique[i - 1].x,
      historique[i].y - historique[i - 1].y
    )

    if (parcouru >= recul) {
      return historique[i - 1]
    }
  }

  return null
}

// la différence entre 2 angles

function ecartAngle(a, b) {

  let ecart = Math.abs(a - b) % (Math.PI * 2)

  if (ecart > Math.PI) {
    ecart = Math.PI * 2 - ecart
  }

  return ecart
}

// la taille de l'écran ///////////////////////////////////

function ajusteLaTaille() {

  largeurEcran = window.innerWidth
  hauteurEcran = window.innerHeight

  canvas.width = largeurEcran * ratio
  canvas.height = hauteurEcran * ratio

  canvas.style.width = largeurEcran + "px"
  canvas.style.height = hauteurEcran + "px"

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.imageSmoothingQuality = "high"

  if (motifCarreaux) {

    const tailleDesCarreaux = Math.min(
      largeurEcran / 530,
      hauteurEcran / 850
    )

    motifCarreaux.setTransform(
      new DOMMatrix().scale(tailleDesCarreaux)
    )
  }

  // on garde la trace et la mousse en changeant la taille
  for (const c of [calque, mousse]) {

    const copie = document.createElement("canvas")

    copie.width = c.width
    copie.height = c.height

    if (c.width > 0) {
      copie.getContext("2d").drawImage(c, 0, 0)
    }

    c.width = canvas.width
    c.height = canvas.height

    const pinceau = c.getContext("2d")

    if (copie.width > 0) {
      pinceau.drawImage(copie, 0, 0)
    }

    pinceau.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
}

// une bulle dessinée sur la trace

function dessineBulle(pinceau, x, y, r, epaisseur, phase) {

  pinceau.beginPath()

  for (let i = 0; i <= 40; i++) {

    const a = i / 40 * Math.PI * 2

    const rayon = r * (
      1 +
      0.03 * Math.sin(3 * a + phase) +
      0.015 * Math.sin(5 * a + phase * 2)
    )

    const px = x + Math.cos(a) * rayon
    const py = y + Math.sin(a) * rayon

    if (i === 0) {
      pinceau.moveTo(px, py)
    } else {
      pinceau.lineTo(px, py)
    }
  }

  pinceau.closePath()

  pinceau.fillStyle = "white"
  pinceau.fill()

  pinceau.lineWidth = epaisseur
  pinceau.lineJoin = "round"
  pinceau.strokeStyle = "#111"
  pinceau.stroke()

  // petit reflet
  if (r > 5) {

    pinceau.beginPath()

    pinceau.arc(
      x,
      y,
      r * 0.65,
      Math.PI * 1.1,
      Math.PI * 1.45
    )

    pinceau.lineCap = "round"
    pinceau.stroke()
  }
}

// l'animation ///////////////////////////////////

// quand le savon tape un bord : il s'écrase

function rebond(axe) {

  const vitesse = Math.hypot(vitesseX, vitesseY)

  if (vitesse < 2) return

  const force =
    Math.min(vitesse / forceDeGlisse, 1) *
    forceEcrasement

  if (axe === "x") {

    ecrasX = 1 - force
    ecrasY = 1 + force * 0.6

  } else {

    ecrasY = 1 - force
    ecrasX = 1 + force * 0.6
  }

  ressortX = 0
  ressortY = 0
}

function animation(temps) {

  const file = nombreDeClics >= clicsPourDisparaitre

  // il rétrécit doucement
  const echelleVisee = Math.pow(
    usureParClic,
    nombreDeClics
  )

  echelle += (echelleVisee - echelle) * 0.12

  const l = largeurSavon()
  const h = hauteurSavon()

  const ancienX = savonX
  const ancienY = savonY

  // ----- le savon glisse -----

  savonX += vitesseX
  savonY += vitesseY

  if (!file) {

    // pas de frottement pendant qu'il est dehors, pour qu'il revienne bien
    if (!dehors) {
      vitesseX *= frottement
      vitesseY *= frottement
    }

    if (Math.hypot(vitesseX, vitesseY) < 0.2) {
      vitesseX = vitesseY = 0
    }

  } else {

    // il file tout droit
    if (savonX < -l || savonX > largeurEcran + l) {
      opacite = 0
    }
  }

  // ----- il rebondit OU il sort (tiré au sort) -----

  if (!file) {

    const b = bordsSavon(l, h)

    if (!dehors) {

      const toucheGauche = savonX < b.gauche && vitesseX < 0
      const toucheDroite = savonX > largeurEcran - b.droite && vitesseX > 0
      const toucheHaut = savonY < b.haut && vitesseY < 0
      const toucheBas = savonY > hauteurEcran - b.bas && vitesseY > 0

      if (toucheGauche || toucheDroite || toucheHaut || toucheBas) {

        if (prochainEvenement() === "sortie") {

          // il traverse le bord sans rebondir
          dehors = true

        } else {

          // d'abord il s'écrase...
          if (toucheGauche || toucheDroite) rebond("x")
          if (toucheHaut || toucheBas) rebond("y")

          // ...puis on le colle au bord avec sa forme écrasée
          const e = bordsSavon(l, h)

          if (toucheGauche) {
            savonX = e.gauche
            vitesseX = Math.abs(vitesseX)
          }

          if (toucheDroite) {
            savonX = largeurEcran - e.droite
            vitesseX = -Math.abs(vitesseX)
          }

          if (toucheHaut) {
            savonY = e.haut
            vitesseY = Math.abs(vitesseY)
          }

          if (toucheBas) {
            savonY = hauteurEcran - e.bas
            vitesseY = -Math.abs(vitesseY)
          }
        }
      }
    }

    if (dehors) {

      const sortiGauche = savonX < -b.droite && vitesseX < 0
      const sortiDroite = savonX > largeurEcran + b.gauche && vitesseX > 0
      const sortiHaut = savonY < -b.bas && vitesseY < 0
      const sortiBas = savonY > hauteurEcran + b.haut && vitesseY > 0

      // complètement sorti : on retient le chemin du retour et il attend
      if (finPause === 0 && (sortiGauche || sortiDroite || sortiHaut || sortiBas)) {
        finPause = temps + tempsDehors
        retourX = -vitesseX
        retourY = -vitesseY
        vitesseX = 0
        vitesseY = 0
      }

      // la pause est finie : il revient
      if (finPause !== 0 && temps >= finPause) {
        vitesseX = retourX
        vitesseY = retourY
        finPause = 0
      }

      // il est revenu entièrement dans l'écran : les bords refonctionnent
      if (
        finPause === 0 &&
        savonX >= b.gauche && savonX <= largeurEcran - b.droite &&
        savonY >= b.haut && savonY <= hauteurEcran - b.bas
      ) {
        dehors = false
      }
    }
  }

  // ----- il tourne sur lui-même -----

  const vitesse = Math.hypot(vitesseX, vitesseY)

  if (!file && vitesse > 1.5) {

    rotation += sensRotation *
      vitesse *
      forceDeRotation
  }

  // ----- l'écrasement revient à la normale -----

  ressortX = (
    ressortX +
    (1 - ecrasX) * 0.25
  ) * 0.7

  ressortY = (
    ressortY +
    (1 - ecrasY) * 0.25
  ) * 0.7

  ecrasX += ressortX
  ecrasY += ressortY

  // ----- la trace bleue -----

  if (
    opacite > 0 &&
    (savonX !== ancienX || savonY !== ancienY)
  ) {

    cctx.beginPath()

    cctx.moveTo(ancienX, ancienY)
    cctx.lineTo(savonX, savonY)

    cctx.lineWidth =
      h * (0.28 + 0.05 * Math.sin(temps / 250))

    cctx.lineCap = "round"
    cctx.strokeStyle = couleurTrace

    cctx.stroke()

    // on retient où il est passé
    historique.push({
      x: savonX,
      y: savonY
    })

    if (historique.length > 800) {
      historique.shift()
    }

    // ----- bulles uniquement sur la trace -----

    const distance = Math.hypot(
      savonX - ancienX,
      savonY - ancienY
    )

    const essais = Math.ceil(distance / 12)

    for (let i = 0; i < essais; i++) {

      if (Math.random() < nombreDeBulles * 0.6) {

        const r =
          2 + Math.pow(Math.random(), 3) * l * 0.035

        const p = pointDerriere(
          l * 0.6 + Math.random() * distance
        )

        if (p) {

          dessineBulle(
            mctx,
            p.x + tremble(h * 0.17),
            p.y + tremble(h * 0.17),
            r,
            Math.max(1, r * 0.14),
            Math.random() * 6
          )
        }
      }
    }
  }

  // ----- on dessine le fond -----

  ctx.fillStyle = "white"

  ctx.fillRect(
    0,
    0,
    largeurEcran,
    hauteurEcran
  )

  ctx.fillStyle = motifCarreaux

  ctx.fillRect(
    0,
    0,
    largeurEcran,
    hauteurEcran
  )

  // la trace
  ctx.globalAlpha = opaciteTrace

  ctx.drawImage(
    calque,
    0,
    0,
    largeurEcran,
    hauteurEcran
  )

  ctx.globalAlpha = 1

  // les bulles sur la trace
  ctx.drawImage(
    mousse,
    0,
    0,
    largeurEcran,
    hauteurEcran
  )

  // ----- le savon sans visage ni bulles autour -----

  ctx.globalAlpha = opacite

  ctx.save()

  ctx.translate(savonX, savonY)

  ctx.scale(ecrasX, ecrasY)

  ctx.rotate(rotation)

  // toujours le même dessin : aucun changement d'apparence
  ctx.drawImage(
    savonImage,
    -l / 2,
    -h / 2,
    l,
    h
  )

  ctx.restore()

  ctx.globalAlpha = 1

  requestAnimationFrame(animation)
}

// c'est parti ! ///////////////////////////////////

window.addEventListener("resize", ajusteLaTaille)

canvas.addEventListener("click", clic)

await Promise.all([
  carreaux.decode(),
  savonImage.decode()
])

trouveContour()

motifCarreaux = ctx.createPattern(
  carreaux,
  "repeat"
)

if (!motifCarreaux) {
  throw new Error("Impossible de créer le fond à carreaux")
}

ajusteLaTaille()

requestAnimationFrame(animation)