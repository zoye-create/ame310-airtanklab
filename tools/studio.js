window.studio=function(id){
 const renderer=window.R??=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
 renderer.setSize(1680,840);
 const model=renderStudio(id,renderer);model.paint();
 const bytes=renderer.domElement.toDataURL("image/webp",0.95).split(",")[1];
 model.clear();return bytes;
};
