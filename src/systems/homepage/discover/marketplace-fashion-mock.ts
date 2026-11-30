export type FashionMockProduct = {
  id: string; name: string; description: string; price: number; brand: string; sku: string;
  category: string; subcategory: string; subcategory_slug: string; marketplace_subcategory_id: string | null;
  storefront: 'marketplace'; storeName: 'Simatu Marketplace'; productSource: 'marketplace';
  image_url: string | null; variants: Array<{id:string;sku:string;name:string;price:number;options:Record<string,string>}>;
  attributes: Array<{label:string;data_type:string;unit?:string|null;value:unknown}>;
  stock_quantity: number; is_available: boolean; href: '/marketplace';
};
const collections: Record<string,{names:string[];base:number;brand:string;variants:string[]}> = {
 clothing:{base:180,brand:'Simatu Edit',variants:['XS','S','M','L','XL','XXL'],names:['Relaxed Cotton Tee','Classic Button Shirt','Everyday Knit Top','Straight-Leg Trousers','Linen Blend Shirt','Ribbed Tank','Casual Midi Dress','Denim Jacket','Soft Knit Cardigan','Utility Cargo Pants','Long Sleeve Tee','Wide-Leg Jeans','Printed Blouse','Summer Shorts','Wrap Dress','Oversized Hoodie','Tailored Vest','Pleated Skirt']},
 streetwear:{base:260,brand:'Street Form',variants:['S','M','L','XL','XXL'],names:['Oversized Graphic Tee','Heavyweight Hoodie','Utility Cargo Joggers','Boxy Crewneck','Street Varsity Jacket','Relaxed Denim','Graphic Long Sleeve','Track Pants','Statement Cap','Puffer Vest','Wide Fit Tee','Skate Chino','Colour Block Hoodie','Drop Shoulder Shirt','Workwear Jacket','Rugged Shorts','Street Tote','Layered Sweatshirt']},
 footwear:{base:420,brand:'Urban Step',variants:['UK 3','UK 4','UK 5','UK 6','UK 7','UK 8','UK 9','UK 10'],names:['Everyday Sneakers','Classic Canvas Shoes','Leather Loafers','Strappy Sandals','Chelsea Boots','Running Trainers','Slides','Court Sneakers','Ankle Boots','Minimal Flats','Chunky Sneakers','Trail Shoes','Buckle Sandals','Slip-On Shoes','High Top Sneakers','Smart Derby Shoes','Platform Sandals','Suede Moccasins']},
 bags:{base:320,brand:'Carry Studio',variants:['Small','Medium','Large'],names:['Everyday Tote','Mini Shoulder Bag','Structured Handbag','Canvas Shopper','Crossbody Bag','Laptop Backpack','Weekend Duffel','Bucket Bag','Woven Market Bag','Compact Clutch','Sling Bag','Travel Organizer','Quilted Shoulder Bag','Rolltop Backpack','Satchel Bag','Phone Crossbody','Gym Holdall','Foldable Tote']},
 'modest-fashion':{base:300,brand:'Modest Edit',variants:['S','M','L','XL','XXL'],names:['Flowing Maxi Dress','Longline Tunic','Modest Co-Ord Set','Pleated Maxi Skirt','Lightweight Abaya','High Neck Blouse','Wide Leg Set','Long Sleeve Midi','Layering Kimono','Relaxed Jumpsuit','Covered Occasion Dress','Linen Tunic Dress','Soft Knit Maxi','Tailored Long Jacket','Full Length Shirt Dress','Elegant Cape','Everyday Headscarf','Textured Wrap']},
 vintage:{base:240,brand:'ReLoved Finds',variants:['S','M','L','XL','One Size'],names:['Vintage Denim Jacket','Retro Graphic Tee','Classic Leather Bag','Pre-Loved Knit','90s Straight Jeans','Retro Track Jacket','Vintage Midi Skirt','Classic Blazer','Vintage Canvas Tote','Statement Belt','Old School Sneakers','Retro Button Shirt','Denim Overalls','Vintage Windbreaker','Classic Wool Coat','Pre-Loved Dress','Retro Sweater','Vintage Shoulder Bag']}
};
const fashionImages: Record<string, string[]> = {
  clothing: ['photo-1483985988355-763728e1935b','photo-1521572163474-6864f9cf17ab','photo-1529139574466-a303027c1d8b'],
  streetwear: ['photo-1523398002811-999ca8dec234','photo-1523398002811-999ca8dec234','photo-1529139574466-a303027c1d8b'],
  footwear: ['photo-1542291026-7eec264c27ff','photo-1542291026-7eec264c27ff','photo-1542291026-7eec264c27ff'],
  bags: ['photo-1584917865442-de89df76afd3','photo-1584917865442-de89df76afd3','photo-1584917865442-de89df76afd3'],
  'modest-fashion': ['photo-1594633312681-425c7b97ccd1','photo-1594633312681-425c7b97ccd1','photo-1529139574466-a303027c1d8b'],
  vintage: ['photo-1539109136881-3be0616acf4b','photo-1539109136881-3be0616acf4b','photo-1483985988355-763728e1935b'],
};
const imageFor = (slug: string, index: number): string => {
  const images = fashionImages[slug] || fashionImages.clothing;
  const photoId = images[index % images.length];
  return 'https://images.unsplash.com/' + photoId + '?auto=format&fit=crop&w=900&q=80';
};

const optionsFor = (slug:string, value:string): Record<string,string> => slug==='bags' ? {Size:value} : slug==='footwear' ? {Size:value} : slug==='vintage' && value==='One Size' ? {Fit:value} : {Size:value};
export const FASHION_MOCK_PRODUCTS: FashionMockProduct[] = Object.entries(collections).flatMap(([slug,collection]) =>
  collection.names.map((name,index) => {
    const id='fashion-mock-'+slug+'-'+String(index+1).padStart(2,'0');
    const price=collection.base+(index%6)*75;
    const stock=4+(index%13);
    const options=collection.variants.slice(0,2);
    return {id,name,description:'Mock marketplace listing for '+name+'. Explore the '+slug.replace(/-/g,' ')+' collection.',price,brand:collection.brand,sku:id.toUpperCase(),category:'Fashion',subcategory:slug,subcategory_slug:slug,marketplace_subcategory_id:null,storefront:'marketplace' as const,storeName:'Simatu Marketplace' as const,productSource:'marketplace' as const,image_url:imageFor(slug,index),variants:options.map((value,variantIndex)=>({id:id+'-variant-'+variantIndex,sku:id+'-'+variantIndex,name:value,price,options:optionsFor(slug,value)})),attributes:[{label:'Collection',data_type:'text',value:slug.replace(/-/g,' ')},{label:'Availability',data_type:'text',value:'In stock'}],stock_quantity:stock,is_available:true,href:'/marketplace' as const};
  })
);
export const getFashionMockProducts=(subcategorySlug:string)=>FASHION_MOCK_PRODUCTS.filter(product=>product.subcategory_slug===subcategorySlug);
