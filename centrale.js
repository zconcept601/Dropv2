// DropAffy — js/services/centrale.js
import { q, sb } from './supabase.js';

export const centraleService = (() => {
  const SEL = 'id,title,description,category,price,commission,availability,image_url,is_featured';
  const shape = r => ({id:r.id, title:r.title, description:r.description || '', category:r.category || '', price:Number(r.price), commission:Number(r.commission),
    availability:r.availability, featured:!!r.is_featured, sup:'Réseau DropAffy', city:'', certified:false, supId:'',
    image:r.image_url || '', conditions:'', rating:0, reviews:0});
  async function listProducts({q:term = '', category = ''} = {}) {
    let x = sb.from('products').select(SEL).eq('status', 'active').order('is_featured', {ascending:false}).order('created_at', {ascending:false}).limit(60);
    if (category) x = x.eq('category', category);
    const t = term.replace(/[%,()*]/g, ' ').trim();
    if (t) x = x.or(`title.ilike.%${t}%,description.ilike.%${t}%`);
    return ((await q(x)) || []).map(shape);
  }
  async function listCategories() {
    const rows = (await q(sb.from('products').select('category').eq('status', 'active').limit(200))) || [];
    return [...new Set(rows.map(r => (r.category || '').trim()).filter(Boolean))].sort();
  }
  async function getProduct(id) {
    const r = await q(sb.from('products').select(SEL).eq('id', id).eq('status', 'active').maybeSingle());
    return r ? shape(r) : null;
  }
  async function listReviews() { return []; }
  async function addReview() {}
  return { listProducts, listCategories, getProduct, listReviews, addReview };
})();
