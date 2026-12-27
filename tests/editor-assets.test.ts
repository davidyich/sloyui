import {it,expect} from 'vitest';
import {findEditorAsset,indexEditorAssets,normalizeEditorAssetPath} from '../demo/editor-assets';
it('resolves decoded nested companions against a unique opened document path without network',()=>{
 const file=(name:string,path:string)=>{const value=new File(['x'],name);Object.defineProperty(value,'webkitRelativePath',{value:path});return value;};
 const image=file('photo one.png','project/assets/photo one.png'),doc=file('note.md','project/notes/note.md');
 const files=indexEditorAssets([image,doc]);expect(findEditorAsset(files,'note.md','../assets/photo%20one.png')).toBe(image);
 expect(findEditorAsset(files,'notes/note.md','/assets/photo%20one.png')).toBe(image);
 expect(findEditorAsset(files,'note.md','https://example.com/a.png')).toBeUndefined();expect(findEditorAsset(files,'note.md','../../outside.png')).toBeUndefined();
 expect(normalizeEditorAssetPath('%zz')).toBeUndefined();expect(normalizeEditorAssetPath('..%2f..%2fsecret')).toBeUndefined();
});
