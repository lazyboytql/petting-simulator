export default function Meal({food}){
  return <svg viewBox="0 0 80 80" width="68" height="68" aria-hidden="true">
    <ellipse cx="40" cy="70" rx="30" ry="5" fill="#442411" opacity=".16"/>
    {food.id==="rice" ? <>
      <path fill="#fff9e9" stroke="#e5d7bb" strokeWidth="2" d="M9 36Q9 24 18 24Q20 13 31 15Q39 6 48 14Q63 12 65 25Q72 25 72 38Z"/>
      <path stroke="#dcc6a5" strokeWidth="3" strokeLinecap="round" d="M25 26l3 -3m12 -3l3 2m8 6l4 -2m-20 5l3 -2"/>
      <path fill="#36787a" d="M8 34H72Q70 54 52 62V68H28V62Q10 56 8 34"/>
      <path stroke="#bce2d9" strokeWidth="4" fill="none" d="M10 40H70M29 62H51"/>
    </> : food.id==="soup" ? <g transform="rotate(22 40 40)">
      <rect x="26" y="5" width="28" height="69" rx="3" fill="#cf5735"/>
      <path fill="#ffb856" d="M26 16H54V54L26 62Z"/>
      <path stroke="#ffdcaf" strokeWidth="2" d="M29 10H51M29 69H51"/>
      <path fill="#fff8de" d="M40 21Q22 46 40 46Q58 46 40 21"/>
      <circle cx="43" cy="39" r="3" fill="#ea8247"/>
    </g> : <>
      <path fill="#b44530" d="M9 27H71V59C71 73 9 73 9 59Z"/>
      <ellipse cx="40" cy="27" rx="31" ry="12" fill="#dedbd0"/>
      <ellipse cx="40" cy="27" rx="26" ry="9" fill="#985332"/>
      <path fill="#d58c62" d="M16 28Q19 20 31 22Q40 15 50 22Q62 21 64 29Q40 37 16 28"/>
      <path fill="#ffe4ab" d="M24 51Q34 38 48 48L56 43V59L48 54Q34 64 24 51"/>
      <circle cx="32" cy="51" r="2" fill="#90301d"/>
      <path d="M10 59Q40 75 70 59" fill="none" stroke="#e1cbad" strokeWidth="4"/>
    </>}
  </svg>;
}
