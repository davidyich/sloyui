import {TreeView} from '../src';
import {overviewPages,type CatalogRoute,type OverviewRoute} from './catalog';
import {useCatalogText} from './catalog-locale';

/** Keep documentation open while sharing the kit's hover and keyboard navigation. */
export function CatalogDocumentNavigation({route,onNavigate}:{route:CatalogRoute;onNavigate:(route:OverviewRoute)=>void}){
 const c=useCatalogText();
 return <TreeView className="catalog-doc-links" label={c('Документация')} selectedId={route}
  nodes={overviewPages.map(page=>({id:page.id,label:c(page.label),href:`#${page.id}`,icon:false}))}
  onSelect={node=>onNavigate(node.id as OverviewRoute)}/>;
}
