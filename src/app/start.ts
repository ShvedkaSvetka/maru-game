import {isInvited} from '../features/together';

/** Па спасылцы-запрашэнні адкрываецца старонка сябра, інакш — сама гульня. */
void (isInvited(location.hash) ? import('./guest') : import('./main'));
addEventListener('hashchange', () => isInvited(location.hash) && location.reload());
