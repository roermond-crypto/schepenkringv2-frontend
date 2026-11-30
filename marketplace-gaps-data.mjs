export const listing = {id:"01K00000000000000000000003",yacht_id:"01K00000000000000000000004",title:"Smelne 950 AK",slug:"smelne-950-ak",status:"draft",locale:"nl",description:"Public yacht description",asking_price_minor:8900000,currency:"EUR",location_public:"Rotterdam",version:1,active_revision_id:null,review:null};
export const yacht = {make:"Smelne",model:"950 AK",name:null,vessel_type:"motor_yacht",build_year:1985,loa_cm:950,beam_cm:320,draft_cm:100,hull_material:"Steel"};
export const image = {asset_id:"photo-1",url:"/api/v1/public/media/photo-1",width:1200,height:800,alt_text:{nl:"Zijaanzicht"}};
export const card = {...listing,...yacht,status:"published",hero_image:image,location:"Rotterdam"};
export const detail = {...card,yacht,images:[image,{...image,asset_id:"photo-2",alt_text:{nl:"Interieur"}}],specifications:[{section_key:"engines",label_i18n:{nl:"Motoren"},fields:[{field_key:"engine.make",repeat_instance_key:"engine-1",label_i18n:{nl:"Merk"},value:"Volvo Penta",unit:null,unknown:false}]}],seo:{canonical_url:"http://localhost/nl/jachten/smelne-950-ak",hreflang:{nl:"http://localhost/nl/jachten/smelne-950-ak"},robots:"index,follow",open_graph:{image:image.url},schema_org:{"@type":"Product",name:listing.title}}};
export const revisions = [{id:"01K00000000000000000000005",revision_no:1,approval_status:"pending",reason:null,is_active:false,snapshot:{listing:{title:listing.title,description:listing.description},yacht,specifications:detail.specifications,media:[{media_asset_id:image.asset_id,usage:"hero"}]}}];
export const capture = key => ({
  "public-listing-detail":{data:detail}, "listing-revisions":{data:revisions},
}[key]);
