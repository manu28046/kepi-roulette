import { ITEMS, ITEM_IDS } from '@kepi/shared';
import { useEffect, useRef } from 'react';
import { set } from '../store';

export function Rules() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const close = () => set({ rules: false });
  return (
    <dialog ref={ref} className="sheet rules" onClose={close} onClick={(e) => { if (e.target === ref.current) close(); }}>
      <header><b>Règlement intérieur</b><button type="button" className="link" onClick={close}>Fermer</button></header>
      <div className="rules-body">
        <p>Dernier agent debout, dernier agent en service. Chacun commence avec 4 PV.</p>
        <h3>À ton tour</h3>
        <ol><li>Utilise jusqu’à 2 objets, ou aucun.</li><li>Vise quelqu’un, ou toi-même. Tirer est obligatoire.</li><li>Balle réelle : 1 dégât. Au suivant.</li><li>Balle à blanc sur toi : <b>tu rejoues.</b> Sur un autre : au suivant.</li></ol>
        <p>Tu as 30 secondes. Passé ce délai, tu te tires dessus.</p>
        <h3>Le chargeur</h3>
        <p>À chaque manche, on annonce le nombre de balles réelles et à blanc, jamais leur ordre. Personne ne compte à ta place : retiens les tirs. Chaque survivant reçoit aussi 2 objets, conservés d’une manche à l’autre.</p>
        <h3>Les scellés</h3>
        <dl>{ITEM_IDS.map((id) => <div key={id}><dt>{ITEMS[id].name}</dt><dd>{ITEMS[id].effect}</dd></div>)}</dl>
        <h3>Cas particuliers</h3>
        <ul>
          <li>Le Gyrophare est perdu si la balle est à blanc. Si le tir est dévié, les 2 dégâts suivent.</li>
          <li>Le Gendarme en carton peut renvoyer la balle au tireur. Il ne protège pas d’un Carnet de PV.</li>
          <li>Garde à vue et Carnet sur le même joueur : il saute son tour, puis se tire dessus au suivant.</li>
          <li>Après une garde à vue, un joueur doit rejouer avant d’y retourner.</li>
          <li>Un même effet ne se cumule pas. Les effets en attente survivent au changement de manche.</li>
          <li>Déconnecté ? Ta place est gardée 2 minutes ; le serveur te tire dessus à chacun de tes tours.</li>
        </ul>
      </div>
    </dialog>
  );
}
