declare const competitionId:string;
declare const teamId:string;declare const token:string;declare const leagueId:string;
declare const resvId:string;
declare const io: BrowserSocketFactory;
var socket: BrowserSocket;
interface ReservationScope extends angular.IScope {currentLang:string;displayLang:string;competitionId:string;competition:CompetitionSummary;leagues:LeagueSummary[];resv:ReservationDetails;go(path:string):void;getLeagueName(id:string):string;time(time:string):string|undefined;langContent(data: LocalizedText[] & Partial<Record<LocalizedTextKey,object>> | null | undefined,target:LocalizedTextKey):object|string|undefined;teamId:string;token:string;leagueName:string;myBook:ReservationSlot|null;deadline():string|undefined;inDeadline():boolean;book(slotId:string):void;cancel(slot:ReservationSlot):void;}
var app = angular.module("ResvForm", ['ngTouch','ngAnimate', 'pascalprecht.translate', 'ngCookies', 'ngSanitize']);

app.controller("ResvFormController", ['$scope', '$http', '$translate','$sce', function ($scope: ReservationScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, $sce: angular.ISCEService) {
    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });

    let trans: Record<string,string> = {};
    function loadTranslation(tag: string){
        $translate(`reservation.js.${tag}`).then(function (val) {
            trans[tag] = val;
        }, function (translationId) {
        // = translationId;
        });
    }

    loadTranslation("booked");
    loadTranslation("bookedMes");
    loadTranslation("cancel");
    loadTranslation("cancelMes");
    loadTranslation("canceled");
    loadTranslation("canceledMes");
    loadTranslation("cancelButton");
    loadTranslation("cancelKeep");

    const currentLang = $translate.proposedLanguage() || $translate.use();
    const availableLangs =  $translate.getAvailableLanguageKeys();
    $scope.currentLang = currentLang;
    $scope.displayLang = currentLang;

    
    $scope.competitionId = competitionId;
    $scope.teamId = teamId;
    $scope.token = token;
    $scope.myBook = null;

    $scope.go = function (path: string) {
        window.location.href = path
    }

    $scope.getLeagueName = function (id: string){
        return($scope.leagues.find(l => l.id === id)!.name)
    }
    
    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagueName = response.data.find(l => l.id === leagueId)!.name;
        $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
            $scope.competition = response.data
        })
    })

    function updateList(){
        $http.get<ReservationDetails>(`/api/reservation/book/${teamId}/${token}/${resvId}`).then(function (response) {
            $scope.resv = response.data;
            let booked = $scope.resv.slot.filter(s => s.myBooked);
            $scope.myBook = null;
            if(booked.length == 1){
                $scope.myBook = booked[0];
            }

            //Check 1st lang
            for(let l of $scope.resv.languages){
                if(l.language == $scope.displayLang && l.enable) return;
            }
    
            //Set alternative lang
            for(let l of $scope.resv.languages){
                if(l.enable){
                    $scope.displayLang = l.language;
                    return;
                }
            }
        })
    }
    updateList();
    

    $scope.time = function(time: string){
        if(!time) return;
        let options: Intl.DateTimeFormatOptions = {weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric",timeZoneName:"short"};
        return(new Intl.DateTimeFormat(navigator.language, options).format(new Date(time).getTime()));
    }

    $scope.deadline = function(){
        if(!$scope.resv) return;
        let d = new Date($scope.resv.deadline);
        let options: Intl.DateTimeFormatOptions = { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",timeZoneName:"long" };
        return(new Intl.DateTimeFormat(navigator.language, options).format(d));
    }

    $scope.inDeadline = function(){
        if(!$scope.resv) return false;
        let d = new Date($scope.resv.deadline);
        return d > new Date();
    }

    $scope.book = function(slotId: string){
        $http.post(`/api/reservation/book/${teamId}/${token}/${resvId}` , {"slotId": slotId}).then(function (response) {
            Swal.fire(
                trans["booked"],
                trans["bookedMes"],
                'success'
            )
            updateList();
        }, function (response: BrowserHttpError) {
            Swal.fire(
                'Oops...',
                response.data.msg,
                'error'
            )
            updateList();
        });
    }

    $scope.cancel = function(slot: ReservationSlot){
        Swal.fire({
            title: trans["cancel"],
            html: `${trans["cancelMes"]}<br><strong>${$scope.time(slot.start)}</strong>`,
            type: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: trans["cancelButton"],
            cancelButtonText: trans["cancelKeep"]
            }).then((result) => {
            if (result.value) {
                $http.post(`/api/reservation/cancel/${teamId}/${token}/${resvId}` , {"slotId": slot.slotId}).then(function (response) {
                    Swal.fire(
                        trans["canceled"],
                        trans["canceledMes"],
                        'success'
                    )
                    updateList();
                }, function (response: BrowserHttpError) {
                    Swal.fire(
                        'Oops...',
                        response.data.msg,
                        'error'
                    )
                    updateList();
                });
            }
        })

        
    }

    $scope.langContent = function(data: LocalizedText[] & Partial<Record<LocalizedTextKey,object>> | null | undefined, target: LocalizedTextKey){
        if(!data) return;
        if(data[target]) return data[target];
        data[target] = $sce.trustAsHtml(data.filter( function( value: LocalizedText ) {
            return value.language == $scope.displayLang;        
        })[0][target]);

        return(data[target]);
    }

    socket = io(window.location.origin, {
        transports: ['websocket']
    });

    socket.emit('subscribe', `reservation/${resvId}`);

    socket.on('update', function () {
        updateList();
    });
    socket.on('disconnect', function() {
        socket.emit('subscribe', `reservation/${resvId}`);
    })

    $(window).on('beforeunload', function () {
        socket.emit('unsubscribe', `reservation/${resvId}`);
    });
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
