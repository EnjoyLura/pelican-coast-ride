const {execFileSync}=require('node:child_process')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const token=execFileSync('git',['credential','fill'],{input:'protocol=https\nhost=github.com\n\n',encoding:'utf8',env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never'}}).match(/^password=(.+)$/m)[1]
async function api(path,method='GET',data){
 const r=await fetch('https://api.github.com/'+path,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},body:JSON.stringify(data)})
 if(!r.ok)throw Error(path+' '+r.status+' '+(await r.text()).slice(0,250))
 return r.status===204?{}:r.json()
}
;(async()=>{
 const {login}=await api('user')
 console.log(login)
 const name='pelican-coast-ride',repo=login+'/'+name,path='repos/'+repo
 const fs=require('node:fs'),crypto=require('node:crypto')
 const html=fs.readFileSync('outputs/index.html')
 if(!html.includes('</html>')||/\b(?:src|href)=["'](?!#)/i.test(html.toString()))throw Error('Expected a standalone HTML file')
 const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
 const remote='https://github.com/'+repo+'.git'
 if(git('ls-files')!=='outputs/index.html\nscripts/publish.cjs'||git('status','--porcelain','--untracked-files=no'))throw Error('Commit the HTML and publisher before publishing')
 if(!git('remote').includes('origin')){
   await api('user/repos','POST',{name,private:false,description:'鹈鹕的海岸骑行 · A looping SVG animation'})
   git('remote','add','origin',remote)
 }
 if(git('remote','get-url','origin')!==remote)throw Error('Unexpected remote')
 git('push','-u','origin','main')
 const sha=git('subtree','split','--prefix=outputs')
 git('push','origin',sha+':refs/heads/gh-pages')
 let pages
 try{pages=await api(path+'/pages')}catch(e){
   if(!e.message.includes('404'))throw e
   pages=await api(path+'/pages','POST',{source:{branch:'gh-pages',path:'/'}})
 }
 const url=pages.html_url+'?v='+sha.slice(0,10)
 console.log(url)
 for(let i=0;i<45;i++){
   try{
     const build=await api(path+'/pages/builds/latest')
     if(build.commit===sha&&build.status==='built'){
       const r=await fetch(url,{cache:'no-store'})
       if(r.ok&&hash(Buffer.from(await r.arrayBuffer()))===hash(html)){console.log('Verified',sha,hash(html));return}
     }
   }catch(e){if(i%6===0)console.log(e.message)}
   await new Promise(resolve=>setTimeout(resolve,4000))
 }
 throw Error('Pages build or SHA-256 verification incomplete')
})().catch(e=>{console.error(e.message);process.exitCode=1})

