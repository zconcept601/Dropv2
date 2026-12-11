// DropAffy — js/pages/forms.js
import { app, toast } from '../components/ui.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { esc } from '../utils/format.js';

export async function showSupplierForm(supplier=null, privateInfo={}) {
  const editing=!!supplier;
  const publicLocked=editing && supplier.approval_status==='approved';
  const field=(id,label,value='',required=false,type='text',locked=false)=>`<label>${label}<input id="${id}" type="${type}" value="${esc(value||'')}" ${required?'required':''} ${locked?'disabled':''}></label>`;
  app.innerHTML=`<a href="#/activity/fournisseurs">← Gestion de fournisseurs et d’offres</a><h1>${editing?'Modifier la fiche':'Ajouter un fournisseur'}</h1><form id="supplierForm" class="card">
    <h2>Fiche commerciale</h2>${field('sname','Nom commercial',supplier?.display_name,true,'text',publicLocked)}${field('scat','Catégorie',supplier?.category,false,'text',publicLocked)}${field('scity','Ville',supplier?.city,false,'text',publicLocked)}
    <h2>Informations confidentielles</h2>${field('sreal','Nom réel / raison sociale',privateInfo.real_name,true)}${field('sphone','Téléphone',privateInfo.phone,true,'tel')}${field('swa','WhatsApp',privateInfo.whatsapp,true,'tel')}${field('saddress','Adresse physique',privateInfo.physical_address,true)}<label>Notes<textarea id="snotes" rows="3">${esc(privateInfo.notes||'')}</textarea></label>
    <p class="mut">${publicLocked?'La fiche commerciale est déjà publiée : ses modifications publiques nécessiteront une demande de validation. Vous pouvez mettre à jour les coordonnées confidentielles ici.':editing?'Les changements seront enregistrés sur la fiche existante.':'La fiche sera envoyée à l’administration pour validation avant publication.'}</p><button class="full">${editing?'Enregistrer les modifications':'Soumettre le fournisseur'}</button></form>`;
  document.getElementById('supplierForm').onsubmit=async e=>{e.preventDefault();const val=id=>document.getElementById(id).value.trim();const btn=e.target.querySelector('button');btn.disabled=true;btn.textContent='Enregistrement…';
    try{
      if(editing){
        if(!publicLocked) await q(sb.from('suppliers').update({display_name:val('sname'),category:val('scat')||null,city:val('scity')||null}).eq('id',supplier.id));
        await q(sb.from('supplier_private').upsert({supplier_id:supplier.id,real_name:val('sreal'),phone:val('sphone'),whatsapp:val('swa'),physical_address:val('saddress'),notes:val('snotes')||null},{onConflict:'supplier_id'}));
        toast('Fiche fournisseur mise à jour.');location.hash='#/seller/'+supplier.id;
      }else{
        const id=await q(sb.rpc('create_supplier_with_private',{p_display_name:val('sname'),p_category:val('scat')||null,p_city:val('scity')||null,p_real_name:val('sreal'),p_phone:val('sphone'),p_whatsapp:val('swa'),p_physical_address:val('saddress'),p_notes:val('snotes')||null}));
        toast('Fiche soumise à validation.');location.hash='#/seller/'+id;
      }
    }catch(err){btn.disabled=false;btn.textContent=editing?'Enregistrer les modifications':'Soumettre le fournisseur';}
  };
}

export async function showProductForm(supplierId) {
  app.innerHTML=`<a href="#/seller/${encodeURIComponent(supplierId)}">← Retour au fournisseur</a><h1>Ajouter un produit</h1><form id="productForm" class="card">
    <label>Nom du produit<input id="ptitle" required maxlength="120"></label><label>Description<textarea id="pdesc" rows="4" maxlength="2000" required></textarea></label>
    <label>Catégorie<input id="pcat" required></label><label>Prix de vente (FCFA)<input id="pprice" type="number" min="1" step="1" required></label>
    <label>Commission totale proposée (FCFA)<input id="pcommission" type="number" min="0" step="1" required></label>
    <label>Disponibilité<select id="pavailability"><option value="unconfirmed">À confirmer</option><option value="in_stock">En stock</option><option value="limited">Stock limité</option><option value="out_of_stock">Rupture</option></select></label>
    <label>Photo du produit (JPEG, PNG ou WebP · 5 Mo max)<input id="pimage" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <p class="mut">Le produit sera soumis à validation. Il ne sera pas visible dans le catalogue avant approbation. Les 10 offres incluses dans l’abonnement sont prises en compte ; les offres supplémentaires nécessitent un paiement distinct.</p><button class="full">Soumettre le produit</button></form>`;
  document.getElementById('productForm').onsubmit=async e=>{e.preventDefault();const g=id=>document.getElementById(id),btn=e.target.querySelector('button');const title=g('ptitle').value.trim(),price=Number(g('pprice').value),commission=Number(g('pcommission').value),file=g('pimage').files[0];
    if(!title||!Number.isFinite(price)||price<=0||!Number.isFinite(commission)||commission<0){toast('Vérifiez les montants et le nom du produit.');return;}
    if(file&&(file.size>5242880||!['image/jpeg','image/png','image/webp'].includes(file.type))){toast('Photo invalide : 5 Mo maximum, JPEG, PNG ou WebP.');return;}
    btn.disabled=true;btn.textContent='Envoi…';
    try{
      const pid=crypto.randomUUID();let imageUrl=null;
      if(file){const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';const path=`${supplierId}/${pid}/photo.${ext}`;
        const up=await sb.storage.from('centrale-products').upload(path,file,{upsert:false,contentType:file.type});if(up.error)throw up.error;
        imageUrl=sb.storage.from('centrale-products').getPublicUrl(path).data.publicUrl;
      }
      await q(sb.from('products').insert({id:pid,supplier_id:supplierId,title,description:g('pdesc').value.trim(),category:g('pcat').value.trim(),price,commission,availability:g('pavailability').value,status:'pending',created_by:state.me.id,image_url:imageUrl}));
      toast('Produit soumis à validation.');location.hash='#/seller/'+supplierId;
    }catch(err){btn.disabled=false;btn.textContent='Soumettre le produit';}
  };
}
