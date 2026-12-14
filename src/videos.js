export function entries(xml,source){
  return xml.split('<entry>').slice(1,9).flatMap(e=>{
    const id=e.match(/<yt:videoId>([\w-]{11})</)?.[1]
    const date=e.match(/<published>(\d{4}-\d\d-\d\d)T/)?.[1]
    const title=e.match(/<title>([^<]+)</)?.[1]?.replaceAll('&amp;','&')
    return id&&date&&title?[{title,date,source,url:'https://www.youtube.com/watch?v='+id}]:[]
  })
}
