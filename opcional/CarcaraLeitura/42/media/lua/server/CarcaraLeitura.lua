-- Somente servidor. Não modifica o personagem nem aceita mensagens do cliente.
if not isServer() then return end
local function read(f)
 local ok,v=pcall(f)
 if ok then return v end
end
local function clean(v)
 return (tostring(v or ""):gsub("[%c]"," "))
end
-- CarcaraLeitura 3. Escrita local, sem mensagens de rede.
local function displayName(p)
 local d=read(function() return p:getDescriptor() end)
 local first=read(function() return d:getForename() end) or read(function() return p:getForename() end)
 local last=read(function() return d:getSurname() end) or read(function() return p:getSurname() end)
 if first and last then return (clean(first.." "..last):gsub("%s+"," "):gsub("^ ",""):gsub(" $","")) end
end
local function sex(p)
 local v=read(function() return p:isFemale() end)
 if v==nil then v=read(function() return p:getDescriptor():isFemale() end) end
 if v==true then return "Feminino" elseif v==false then return "Masculino" end
end
local function traitIds(p)
 local t=read(function() return p:getCharacterTraits():getKnownTraits() end) or read(function() return p:getTraits() end)
 if not t then return "" end
 local ids={}
 for i=0,math.min(59,t:size()-1) do
  local item=t:get(i)
  local id=read(function() return item:getId() end) or item
  local s=string.lower(tostring(id)):gsub("^base:","")
  if #s<=48 and s:match("^[a-z][a-z0-9_]+$") then table.insert(ids,s) end
 end
 return table.concat(ids,",")
end
local profileCache=setmetatable({},{__mode="k"})
local function persist(p,user,name,values)
 local sid=tostring(p:getSteamID())
 if #sid~=17 or not sid:match("^7656%d+$") then return end
 local at=getTimestampMs()
 local payload=table.concat({sid,(clean(user)),(clean(name)),values.sex or "",values.health or "",values.survivors or "",values.recipes or "",values.traits or ""},"\t")
 local prev=profileCache[p]
 if prev and prev.body==payload and at-prev.at<300000 then return end
 local f=getFileWriter("carcara-vidas.tsv",true,true)
 if f then
  f:write("P3\t"..string.format("%.0f",at).."\t"..payload.."\n")
  f:close()
  profileCache[p]={body=payload,at=at}
 end
end
local function capture()
 local players=getOnlinePlayers()
 local out={"CARCARA1"}
 for i=0,players:size()-1 do
  local p=players:get(i)
  local name=displayName(p)
  local user=read(function() return p:getUsername() end)
  if name and user then
   table.insert(out,"P\t"..clean(user).."\t"..clean(name))
   local values={}
   local function emit(k,f)
    local v=read(f)
    if v~=nil then values[k]=clean(v);table.insert(out,k.."\t"..clean(v)) end
   end
   emit("recipes",function() return p:getKnownRecipes():size() end)
   emit("hours",function() return p:getHoursSurvived() end)
   emit("kills",function() return p:getZombieKills() end)
   emit("survivors",function() return p:getSurvivorKills() end)
   emit("profession",function() return p:getDescriptor():getProfession() end)
   emit("tile",function() return math.floor(p:getX())..","..math.floor(p:getY())..","..math.floor(p:getZ()) end)
   emit("sex",function() return sex(p) end)
   emit("traits",function() return traitIds(p) end)
   emit("health",function() return p:getBodyDamage():getOverallBodyHealth() end)
   pcall(persist,p,user,name,values)
   for _,key in ipairs({"Weight","Calories","Proteins","Carbohydrates","Lipids"}) do
    emit(key,function() local n=p:getNutrition();return n["get"..key](n) end)
   end
   for _,key in ipairs({"Hunger","Thirst","Fatigue","Stress","Panic","Pain","Endurance","Boredom","Wetness","Unhappiness"}) do
    emit(key,function() local s=p:getStats();return s["get"..key](s) end)
   end
   for _,key in ipairs({"Strength","Fitness","Sprinting","Lightfoot","Nimble","Sneak","Axe","Blunt","SmallBlunt","LongBlade","SmallBlade","Spear","Maintenance","Aiming","Reloading","Woodwork","Cooking","Farming","Doctor","Electricity","Mechanics","Tailoring","MetalWelding","Blacksmith","Melting","Masonry","Pottery","Glassmaking","Carving","FlintKnapping","Butchering","Husbandry","Fishing","Trapping","PlantScavenging","Tracking"}) do
    emit("skill."..key,function() if Perks[key] then return p:getPerkLevel(Perks[key]) end end)
   end
   read(function()
    local parts=p:getBodyDamage():getBodyParts()
    local checked=0
    for j=0,parts:size()-1 do
     local part=parts:get(j)
     for _,k in ipairs({"bitten","scratched","bleeding","deepWounded","bandaged"}) do
      emit("wound",function() local v=part[k](part);checked=checked+1;if v then return tostring(part:getType()).." / "..k end end)
     end
    end
    if checked>0 and checked==parts:size()*5 then table.insert(out,"woundsChecked\t1") end
   end)
  end
 end
 local f=getFileWriter("carcara-observado.txt",true,false)
 if f then f:write(table.concat(out,"\n").."\nEND\n");f:close() end
end
local lastCapture=0
local function tick()
 local ok=pcall(capture)
 if not ok then print("[CarcaraLeitura 3] Falha na captura do perfil") end
 lastCapture=read(function() return getTimestampMs() end) or lastCapture
end
if Events.OnTick then
 local frames=0
 Events.OnTick.Add(function()
  frames=frames+1
  if frames<60 then return end
  frames=0
  local now=read(function() return getTimestampMs() end)
  if now and now-lastCapture>=20000 then tick() end
 end)
end
Events.EveryOneMinute.Add(tick)
if Events.OnPlayerDeath then Events.OnPlayerDeath.Add(tick) end
if Events.OnZombieDead then
 local last=nil
 Events.OnZombieDead.Add(function()
  local now=read(function() return getTimestampMs() end)
  if now and (not last or now-last>=5000) then last=now;tick() end
 end)
end

-- Registro local de mortes. Exige o evento de morte e um golpe correspondente
-- no mesmo intervalo. Um agressor antigo isolado não identifica uma causa.
local hit=setmetatable({},{__mode="k"})
local function identity(p)
 local name=displayName(p)
 if not name then return nil end
 local sid=tostring(p:getSteamID())
 if #sid~=17 or not sid:match("^%d+$") then return nil end
 return sid,clean(p:getUsername()),name
end
if Events.OnWeaponHitCharacter then
 Events.OnWeaponHitCharacter.Add(function(attacker,victim)
  pcall(function()
   if victim and instanceof(victim,"IsoPlayer") then hit[victim]={at=getTimestampMs(),source=attacker} end
  end)
 end)
end
local function death(victim)
 local at=getTimestampMs()
 local sid,user,name=identity(victim)
 if not sid then return end
 local kind,ksid,ku,kn="unknown","","",""
 local ev=hit[victim]
 hit[victim]=nil
 if ev and at>=ev.at and at-ev.at<=1000 and ev.source~=victim and ev.source==read(function()return victim:getAttackedBy() end) then
  if instanceof(ev.source,"IsoZombie") then kind="zombie"
  elseif instanceof(ev.source,"IsoPlayer") then
   local id,u,n=identity(ev.source)
   if id and id~=sid then kind,ksid,ku,kn="player",id,u,n end
  end
 end
 local f=getFileWriter("carcara-obitos.tsv",true,true)
 if f then f:write(table.concat({"D1",string.format("%.0f",at),sid,user,name,kind,ksid,ku,kn},"\t").."\n");f:close() end
end
if Events.OnPlayerDeath then Events.OnPlayerDeath.Add(function(v) pcall(death,v) end) end

-- Amostras persistentes no servidor. Sem inventário, chat ou posição.
local lastSample=setmetatable({},{__mode="k"})
local function sample(p,force,born)
 local sid,user,name=identity(p)
 if not sid or name=="" or user=="" then return end
 local at=getTimestampMs()
 if not force and lastSample[p] and at-lastSample[p]<60000 then return end
 local job=read(function() return p:getDescriptor():getCharacterProfession():getId() end)
   or read(function() return p:getDescriptor():getProfession() end)
 local fields={born and "C1" or "S2",string.format("%.0f",at),sid,user,name,(clean(job))}
 local n=read(function()return p:getNutrition() end)
 for _,key in ipairs({"Weight","Calories","Proteins","Lipids","Carbohydrates"}) do
  local v=read(function() return n["get"..key](n) end)
  table.insert(fields,(clean(v)))
 end
 local f=getFileWriter("carcara-vidas.tsv",true,true)
 if f then f:write(table.concat(fields,"\t").."\n");f:close();lastSample[p]=at end
end
local function sampleOnline()
 local list=getOnlinePlayers()
 for i=0,list:size()-1 do pcall(sample,list:get(i),false,false) end
end
Events.EveryOneMinute.Add(function() pcall(sampleOnline) end)
if Events.OnPlayerDeath then Events.OnPlayerDeath.Add(function(p) pcall(sample,p,true,false) end) end
-- Este evento pode não existir no servidor dedicado. Reconexão não cria vida.
if Events.OnNewGame then Events.OnNewGame.Add(function(p)
 if read(function()return p:getHoursSurvived() end)==0 then pcall(sample,p,true,true) end
end) end

-- Aprendizado privado. Consultas no servidor, sem aceitar títulos enviados pelo cliente.
local catalog,books
local previous=setmetatable({},{__mode="k"})
local function videoCatalog()
 local rm=read(function() return getRecordedMedia() end) or read(function() return getZomboidRadio():getRecordedMedia() end)
 if not rm then return end
 local data=rm:getAllMediaForType(1)
 local rows,owner={},{}
 for i=0,data:size()-1 do
  local m=data:get(i)
  local title=read(function() return m:getTranslatedItemDisplayName() end) or m:getId()
  local row={title=title,keys={}}
  for j=0,m:getLineCount()-1 do
   local id=m:getLine(j):getTextGuid()
   if id and id~="" then
    if owner[id] and owner[id]~=row then owner[id]=true else owner[id]=row end
    table.insert(row.keys,id)
   end
  end
  table.insert(rows,row)
 end
 local result={}
 for _,row in ipairs(rows) do
  local keys={}
  for _,id in ipairs(row.keys) do if owner[id]==row then table.insert(keys,id) end end
  table.insert(result,{title=row.title,keys=keys})
 end
 if #result>0 then return result end
end
local function literature()
 local all=getScriptManager():getAllItems()
 local result={}
 for i=0,all:size()-1 do
  local item=all:get(i)
  local id=item:getFullName()
  local lower=string.lower(id)
  if lower:find("mag") or lower:find("book") or lower:find("comic") or lower:find("journal") then
   table.insert(result,{id=id,title=read(function() return item:getDisplayName() end) or id})
  end
 end
 if #result>0 then return result end
end
local completed=setmetatable({},{__mode="k"})
local function learning(p)
 local sid,user,name=identity(p)
 if not sid or name=="" or user=="" then return end
 local tags,seen={},{}
 local function tag(prefix,value)
  if not value then return end
  local s=clean(value)
  if s=="" or #s>120 or seen[prefix..s] then return end
  seen[prefix..s]=true
  table.insert(tags,prefix..s)
 end
 local recipes=read(function() return p:getKnownRecipes() end)
 local count=read(function() return recipes:size() end)
 if count then
  for j=0,math.min(count,256)-1 do tag("R",read(function() return recipes:get(j) end)) end
 end
 for title,_ in pairs(completed[p] or {}) do tag("B",title) end
 books=books or read(literature)
 for _,b in ipairs(books or {}) do
  local n=read(function() return p:getAlreadyReadPages(b.id) end)
  if type(n)=="number" and n>0 then tag("B",b.title) end
 end
 catalog=catalog or read(videoCatalog)
 for _,v in ipairs(catalog or {}) do
  for _,key in ipairs(v.keys) do
   if read(function() return p:isKnownMediaLine(key) end) then tag("V",v.title);break end
  end
 end
 if #tags==0 and not count then return end
 local body=table.concat({sid,user,name,tostring(count or "")},"\t").."\t"..table.concat(tags,"\t")
 local now=getTimestampMs()
 if previous[p] and previous[p].body==body and now-previous[p].at<300000 then return end
 local f=getFileWriter("carcara-vidas.tsv",true,true)
 if f then
  f:write("L1\t"..string.format("%.0f",getTimestampMs()).."\t"..body.."\n")
  f:close()
  previous[p]={body=body,at=now}
 end
end
local function learningTick()
 local list=getOnlinePlayers()
 for i=0,list:size()-1 do pcall(learning,list:get(i)) end
end
Events.EveryOneMinute.Add(function() pcall(learningTick) end)
if Events.OnPlayerDeath then Events.OnPlayerDeath.Add(function(p) pcall(learning,p) end) end

-- Edições sem contagem de páginas. Preserva o retorno da ação original.
local function installReading()
 if not ISReadABook or type(ISReadABook.complete)~="function" or ISReadABook.carcaraObserver then return end
 local complete=ISReadABook.complete
 ISReadABook.complete=function(self,...)
  local player=self.character
  local title=read(function() return self.item:getDisplayName() end)
  local result=complete(self,...)
  if result==true and player and title then
   pcall(function()
    completed[player]=completed[player] or {}
    completed[player][title]=true
    learning(player)
   end)
  end
  return result
 end
 ISReadABook.carcaraObserver=true
end
if Events.OnServerStarted then Events.OnServerStarted.Add(installReading) end
installReading()
