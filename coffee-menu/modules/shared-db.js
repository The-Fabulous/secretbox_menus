/* Same public project and session as SecretBox. Never include a service key. */
const SB = (() => {
  const url = 'https://xtvozgbnffbqmxzxibiv.supabase.co';
  const key = 'sb_publishable_lv4z065uyps3CKRSRm_ocw_i0G0wPMW';
  let client;
  const auth = () => client ||= supabase.createClient(url,key,{auth:{flowType:'pkce',storageKey:'secretbox-supabase-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  const network = cafe => ({ayu_menu:'ayu',master_coffee:'master',dodo_pizza:'dodo-pizza',zerno:'zerno'})[cafe.id] || cafe.network_id || cafe.id;
  async function read(table, query='select=*') {
    const response = await fetch(url+'/rest/v1/'+table+'?'+query,{headers:{apikey:key},cache:'no-store',signal:AbortSignal.timeout(5000)});
    if(!response.ok) throw Error('SecretBox API unavailable');
    return response.json();
  }
  async function branches(){
    const [rows,nets,hours]=await Promise.all([read('sb_branches'),read('sb_networks'),read('sb_hours')]);
    const names=new Map(nets.map(n=>[n.id,n.name])), schedule=new Map(hours.map(h=>[h.branch_id,h]));
    return rows.map(r=>({...r,shop:names.get(r.network_id),schedule:schedule.get(r.id)||null}));
  }
  async function menu(id){
    const rows=await read('sb_menus','select=document,updated_at&network_id=eq.'+encodeURIComponent(id));
    return rows[0]?.document||null;
  }
  return {auth,network,read,branches,menu};
})();