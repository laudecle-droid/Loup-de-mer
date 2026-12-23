import { ACC, provisional } from '../account/account.js';
// Avec un compte (pseudo choisi, pas suspendu), le salon s'ouvre tout seul en ligne : les amis peuvent le rejoindre
// avec son code. Sans compte, il s'ouvre en ligne quand on clique « Inviter des amis ».
export const lobbyHome = () => !!(ACC.on && ACC.prof && !provisional(ACC.prof.pseudo) && !(ACC.status && ACC.status.banned));
