import { type CanvasTexture, Group, Mesh, Object3D } from 'three';
import { createBoardTexture } from './board/boardArt';
import { createBoardGeometry } from './board/boardMesh';
import { createFigure, type Figure } from './figure';
import { createFinish } from './look/finish';
import { maeva } from './look/maeva';
import { teiki } from './look/teiki';
import type { BoardDesign, SurferLook, SurferRig } from './types';

export function createSurferRig(): SurferRig {
  const group = new Group();
  const board = new Group();
  const body = new Group();
  const anchors = { backHand: new Object3D(), frontHand: new Object3D(), head: new Object3D() };
  body.add(anchors.backHand, anchors.frontHand, anchors.head);
  group.add(board, body);

  const gloss = createFinish({ rim: 0.25, roughness: 0.2 });
  const boardMesh = new Mesh(createBoardGeometry(), gloss);
  boardMesh.castShadow = true;
  boardMesh.receiveShadow = true;
  board.add(boardMesh);

  // Shared by the looks, so that whatever the game plugs into the materials stays plugged.
  const small = { vertexColors: true, peak: 1.7 };
  const materials = {
    skin: createFinish({ ...small, rim: 0.75, glow: 0.05, roughness: 0.46 }),
    cloth: createFinish({ ...small, rim: 0.5, roughness: 0.62 }),
    hair: createFinish({ ...small, rim: 1.1, roughness: 0.62 }),
  };
  const boards = new Map<BoardDesign, CanvasTexture>();
  const figures = new Map<SurferLook, Figure>();

  function figureOf(look: SurferLook): Figure {
    const figure = figures.get(look) ?? createFigure({ teiki, maeva }[look], materials);
    figures.set(look, figure);
    return figure;
  }

  function wear(figure: Figure): Figure {
    materials.skin.map = figure.skinMap;
    if (figure.clothMap) materials.cloth.map = figure.clothMap;
    body.add(figure.root);
    return figure;
  }

  let figure = wear(figureOf('teiki'));
  const rig: SurferRig = {
    group,
    board,
    body,
    anchors,
    update(pose, dt) {
      figure.update(pose, dt);
      figure.palm('back', anchors.backHand.position);
      figure.palm('front', anchors.frontHand.position);
      figure.face(anchors.head.position);
    },
    setBoard(design) {
      const texture = boards.get(design) ?? createBoardTexture(design);
      boards.set(design, texture);
      gloss.map = texture;
    },
    setLook(look) {
      body.remove(figure.root);
      figure = wear(figureOf(look));
    },
  };
  rig.setBoard('corail');
  return rig;
}
