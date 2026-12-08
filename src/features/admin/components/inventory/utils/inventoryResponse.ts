import type {InventoryResponse} from '../types';
import {isNullableString,isNumericValue} from './validation';
export function isInventoryResponse(value:unknown):value is InventoryResponse{
 if(!value||typeof value!=='object')return false;const d=value as Record<string,any>;
 if(!Array.isArray(d.inventory)||!Array.isArray(d.movements)||!d.aggregates||typeof d.aggregates!=='object')return false;
 const items=d.inventory.every((x:any)=>x&&typeof x.product_id==='string'&&typeof x.product_name==='string'&&isNullableString(x.sku)&&isNullableString(x.variant_id)&&isNullableString(x.variant_name)&&(x.price===null||isNumericValue(x.price))&&(x.supplier_cost===null||isNumericValue(x.supplier_cost))&&typeof x.is_active==='boolean'&&isNumericValue(x.on_hand_quantity)&&isNumericValue(x.reserved_quantity)&&isNumericValue(x.available_quantity)&&typeof x.is_initialized==='boolean'&&isNullableString(x.updated_at));
 const moves=d.movements.every((x:any)=>x&&typeof x.id==='string'&&typeof x.product_id==='string'&&isNullableString(x.variant_id)&&typeof x.product_name==='string'&&isNullableString(x.product_sku)&&isNullableString(x.variant_name)&&typeof x.movement_type==='string'&&isNumericValue(x.quantity_delta)&&isNumericValue(x.reserved_delta)&&typeof x.source_type==='string'&&isNullableString(x.reason)&&isNullableString(x.actor_email)&&typeof x.created_at==='string');
 return items&&moves&&isNumericValue(d.aggregates.received)&&isNumericValue(d.aggregates.adjusted);
}
