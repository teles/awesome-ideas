/** Peças prontas, tiradas do que mais se repete nos desenhos do site. São tortas de propósito, com a mancha fora do lugar, para combinar com o que é feito à mão. */
import type { Forma } from './formas';
import type { Idioma } from './ideias';
import { limites } from './transformar';

export interface PecaPronta { id: string; nome: Record<Idioma, string>; formas: Forma[]; rosto?: boolean }
const t = (d: string, espessura?: number): Forma => ({ tipo: 'traco', d, ...(espessura && { espessura }) });
const m = (d: string): Forma => ({ tipo: 'mancha', d });
const p = (cx: number, cy: number, r = 4): Forma => ({ tipo: 'ponto', cx, cy, r });

export const PECAS: { nome: string; pecas: PecaPronta[] }[] = [
  { nome: 'Rostos', pecas: [
    { id: 'happy', nome: { pt: 'Feliz', en: 'Happy' }, rosto: true, formas: [p(86, 73), p(114, 72), t('M90 86C95 94 106 94 111 85')] },
    { id: 'angry', nome: { pt: 'Bravo', en: 'Angry' }, rosto: true, formas: [p(86, 75), p(114, 74), t('M77 64L92 69M123 62L108 68'), t('M91 93C96 86 105 86 110 92')] },
    { id: 'asleep', nome: { pt: 'Dormindo', en: 'Asleep' }, rosto: true, formas: [t('M78 73C81 79 90 79 93 73'), t('M107 72C110 78 119 78 122 71'), t('M95 88C98 91 103 91 106 87')] },
    { id: 'surprised', nome: { pt: 'Surpreso', en: 'Surprised' }, rosto: true, formas: [p(85, 71), p(115, 70), t('M100 83C106 82 109 87 108 92C107 98 95 99 93 92C92 87 95 83 100 83Z')] },
  ] },
  { nome: 'Corpos', pecas: [
    { id: 'phone', nome: { pt: 'Celular', en: 'Phone' }, formas: [m('M75 27L135 25L138 141L78 144Z'), t('M76 19L122 17C128 17 131 20 131 26L133 131C133 137 130 140 124 140L79 142C73 142 70 139 70 133L68 28C68 22 70 19 76 19Z'), t('M94 129L107 128')] },
    { id: 'browser', nome: { pt: 'Navegador', en: 'Browser' }, formas: [m('M42 38L166 34L167 54L43 58Z'), t('M42 31L157 28C162 28 165 31 165 36L167 121C167 126 164 129 159 129L45 132C40 132 37 129 37 124L35 39C35 34 37 31 42 31Z'), t('M37 54L164 51'), p(49, 43, 3), p(61, 42, 3)] },
    { id: 'card', nome: { pt: 'Cartão', en: 'Card' }, formas: [m('M53 60L156 56L159 117L56 121Z'), t('M53 50L145 47C150 47 152 49 152 54L154 104C154 109 152 111 147 111L56 114C51 114 49 112 49 107L47 57C47 52 48 50 53 50Z')] },
    { id: 'bubble', nome: { pt: 'Balão de fala', en: 'Speech bubble' }, formas: [m('M55 45L155 42L157 107L58 110Z'), t('M56 35L142 33C149 33 152 37 152 43L153 93C153 100 149 103 143 103L99 104L80 125L79 105L58 105C51 105 48 102 48 95L47 45C47 39 50 35 56 35Z')] },
    { id: 'circle', nome: { pt: 'Círculo', en: 'Circle' }, formas: [m('M108 41C133 41 151 60 151 85C151 110 132 129 107 129C82 129 64 110 65 84C65 59 84 41 108 41Z'), t('M100 34C126 33 145 53 145 79C145 105 126 124 100 124C74 124 55 105 55 80C55 54 74 35 100 34Z')] },
    { id: 'drop', nome: { pt: 'Gota', en: 'Drop' }, formas: [m('M107 26C112 43 128 60 138 77C149 98 149 119 137 132C124 146 95 147 82 133C69 119 69 97 79 79C88 62 103 47 107 26Z'), t('M101 19C106 38 122 53 132 70C143 90 144 112 132 126C118 141 85 142 71 128C58 114 58 90 69 71C78 55 95 39 101 19Z')] },
    { id: 'pin', nome: { pt: 'Alfinete', en: 'Map pin' }, formas: [m('M107 27C130 26 146 43 145 65C144 90 121 108 109 137C95 109 71 92 70 67C69 44 85 28 107 27Z'), t('M100 20C124 19 141 36 140 59C139 85 114 103 101 135C88 104 62 87 61 61C60 38 77 21 100 20Z')] },
    { id: 'book', nome: { pt: 'Livro', en: 'Book' }, formas: [m('M45 57C65 48 88 51 104 62L105 127C89 116 67 114 47 122Z'), t('M100 54C84 42 58 40 38 48L40 115C60 107 84 109 101 121C117 108 141 105 162 112L160 45C140 38 116 41 100 54Z'), t('M100 54L101 121')] },
    { id: 'mug', nome: { pt: 'Caneca', en: 'Mug' }, formas: [m('M66 63L132 60L130 130L72 132Z'), t('M58 53L126 51L123 118C122 124 119 127 113 127L73 128C67 128 63 125 62 119Z'), t('M126 65C147 60 153 75 147 88C143 98 134 102 124 101'), t('M80 38C75 32 85 28 80 21M103 37C98 31 108 27 103 20', 4.5)] },
    { id: 'cat', nome: { pt: 'Gato', en: 'Cat' }, formas: [m('M59 69L67 36L91 59L121 57L144 32L150 66C156 98 135 128 105 129C75 130 55 102 59 69Z'), t('M52 63L58 27L83 48C93 45 106 45 116 47L140 24L147 60C153 94 131 122 101 123C70 123 48 96 52 63Z'), t('M36 78L23 75M37 91L24 94M163 76L176 72M163 89L176 91', 4.5)] },
    { id: 'cloud', nome: { pt: 'Nuvem', en: 'Cloud' }, formas: [m('M60 117C38 116 36 88 57 84C58 60 90 52 103 70C121 56 146 68 143 89C163 90 164 116 145 118Z'), t('M53 110C30 109 29 81 50 77C51 53 83 45 97 63C115 49 140 61 137 82C158 83 159 109 139 110Z')] },
  ] },
  { nome: 'Membros', pecas: [
    { id: 'waving', nome: { pt: 'Braço acenando', en: 'Waving arm' }, formas: [t('M80 99C96 96 107 84 112 65'), t('M112 65L104 60M112 65L122 59')] },
    { id: 'arm', nome: { pt: 'Braço caído', en: 'Resting arm' }, formas: [t('M116 66C101 70 90 82 87 98')] },
    { id: 'legs', nome: { pt: 'Perninhas', en: 'Little legs' }, formas: [t('M86 65L84 93L73 95M112 64L114 92L125 93')] },
  ] },
  { nome: 'Detalhes', pecas: [
    { id: 'sparks', nome: { pt: 'Brilhos', en: 'Sparks' }, formas: [t('M78 88L66 80M87 74L81 60M103 71L104 56')] },
    { id: 'motion', nome: { pt: 'Movimento', en: 'Motion lines' }, formas: [t('M70 66L104 65M62 80L98 79M72 94L102 93')] },
    { id: 'heart', nome: { pt: 'Coração', en: 'Heart' }, formas: [m('M104 107C84 95 78 82 85 73C91 66 101 68 105 77C109 67 120 65 126 72C132 81 124 95 104 107Z'), t('M100 102C79 89 73 76 80 67C86 60 96 62 100 71C104 61 115 59 121 66C128 75 119 90 100 102Z')] },
    { id: 'star', nome: { pt: 'Estrela', en: 'Star' }, formas: [m('M105 60L112 76L130 78L117 90L121 107L105 98L90 108L93 90L80 79L97 76Z'), t('M100 54L107 71L125 73L112 85L116 102L100 93L84 103L88 85L75 74L93 71Z')] },
    { id: 'note', nome: { pt: 'Nota musical', en: 'Music note' }, formas: [m('M80 104C81 95 95 93 97 101C98 110 82 114 80 104Z'), t('M91 99L89 61L118 54L120 90'), t('M91 99C91 91 77 91 76 100C75 109 91 109 91 99ZM120 90C120 82 106 82 105 91C104 100 120 100 120 90Z')] },
    { id: 'bulb', nome: { pt: 'Lâmpada', en: 'Light bulb' }, formas: [m('M106 47C122 47 131 59 129 73C127 84 119 88 118 98L97 99C96 89 87 84 86 72C85 58 93 47 106 47Z'), t('M100 41C116 40 126 52 124 67C122 79 114 83 113 94L89 95C88 84 79 79 78 67C77 52 86 41 100 41Z'), t('M91 106L112 105M96 116L108 115')] },
  ] },
];

/** O recorte da peça para caber em um botão. */
export const recorte = (p: PecaPronta) => { const { x, y, l, a } = limites(p.formas); return [x - 5, y - 5, l + 10, a + 10].map((n) => Math.round(n)).join(' '); };
