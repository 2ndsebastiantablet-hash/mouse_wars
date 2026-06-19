import { Game } from './game/Game.js';
import { Hud } from './ui/Hud.js';
import '../styles.css';

const canvas = document.querySelector('#game');
const hudRoot = document.querySelector('#hud');
const hud = new Hud(hudRoot);
const game = new Game(canvas, hud);
hud.attach(game);
game.start();
