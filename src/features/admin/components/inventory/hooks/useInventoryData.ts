import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {InventoryResponse,InventoryItem,InventoryMovement,StockSummary,StorefrontFilter} from '../types';
import {isInventoryResponse} from '../utils';
import {calculateStockSummary} from './calculateStockSummary';
type Args={storefrontFilter:StorefrontFilter;accessToken:string;userId:string};
export function useInventoryData({accessToken}:Args){
 const token=useRef(accessToken);token.current=accessToken;
 const [inventory,setInventory]=useState<InventoryItem[]>([]),[movements,setMovements]=useState<InventoryMovement[]>([]),[aggregates,setAggregates]=useState({received:0,adjusted:0}),[isLoading,setIsLoading]=useState(false),[loadError,setLoadError]=useState('');
 const version=useRef(0),controller=useRef<AbortController|null>(null);
 const applyInventoryResponse=useCallback((d:InventoryResponse)=>{setInventory(d.inventory);setMovements(d.movements);setAggregates({received:Number(d.aggregates.received)||0,adjusted:Number(d.aggregates.adjusted)||0});},[]);
 const refreshInventory=useCallback(async()=>{controller.current?.abort();const c=new AbortController();controller.current=c;const v=++version.current;if(!token.current){setLoadError('Your admin session has expired. Please sign in again.');setIsLoading(false);return;}setIsLoading(true);setLoadError('');try{const r=await fetch('/api/marketplace-inventory',{headers:{Authorization:`Bearer ${token.current}`,Accept:'application/json'},cache:'no-store',signal:c.signal});const d=await r.json();if(c.signal.aborted||v!==version.current)return;if(!r.ok)throw new Error(d?.error||'Unable to load marketplace inventory.');if(!isInventoryResponse(d))throw new Error('The marketplace inventory response has an invalid format.');applyInventoryResponse(d);}catch(e){if(c.signal.aborted||v!==version.current)return;setLoadError(e instanceof Error?e.message:'Unable to load marketplace inventory.');}finally{if(v===version.current)setIsLoading(false);}},[applyInventoryResponse]);
 useEffect(()=>{void refreshInventory();return()=>{version.current++;controller.current?.abort();controller.current=null;};},[refreshInventory]);
 const stockSummary=useMemo<StockSummary>(()=>calculateStockSummary(inventory,aggregates),[inventory,aggregates]);
 return{inventory,movements,isLoading,loadError,stockSummary,refreshInventory,applyInventoryResponse,setLoadError};
}
